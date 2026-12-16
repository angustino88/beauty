import { useCallback } from "react";
import { useMsal } from "@azure/msal-react";
import { AuthError } from "@azure/msal-browser";
import { useAppDispatch } from "@/app/store";
import { getApiErrorMessage } from "@/shared/notifications";
import { authActions } from "../authSlice";
import { useAadLoginMutation, requestLoginCsrfToken } from "../api";
import { setCsrfToken } from "@/shared/lib/csrf";
import { clearLoginCredentials, createLoginNonce, hasLoginNonceSecret, takeLoginCredentials } from "../session/loginNonce";
import {
  clearSelectedBackend,
  isRouterMode,
  resolveUserRoute,
  setAvailableBackends,
  setPreferredBackendPrefix,
  setSelectedBackend,
  type RoutedBackend,
} from "@/shared/lib/backendTarget";
import { stubSession } from "../dev/stubPersonaLogin";

const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI as string;

// Module-level flag prevents concurrent autoLogin calls.
// Survives React StrictMode double-mount. Resets on full page reload.
let autoLoginStarted = false;

/**
 * Credentials of a sign-in waiting for the user to choose a workspace (router mode). Memory only: a reload drops
 * them and the user signs in again, because the redirect credentials can be consumed only once.
 */
let pendingLogin: { idToken: string; nonceSecret: string; choices: RoutedBackend[] } | null = null;

export function resetAutoLoginState(): void {
  autoLoginStarted = false;
  pendingLogin = null;
  try {
    clearLoginCredentials();
  } catch {
    // Ignore storage errors
  }
}

function getLoginHint(
  instance: ReturnType<typeof useMsal>["instance"],
): string | undefined {
  const account = instance.getActiveAccount() ?? instance.getAllAccounts()[0];
  return account?.username;
}

export function useLogin() {
  const { instance } = useMsal();
  const dispatch = useAppDispatch();
  const [aadLogin] = useAadLoginMutation();

  /** Signs in to `backend` (router mode) or to the configured backend (direct mode). */
  const completeLogin = useCallback(
    async (idToken: string, nonceSecret: string, backend: RoutedBackend | null) => {
      dispatch(authActions.setLogging(true));
      dispatch(authActions.setError(null));
      try {
        // Every later request (CSRF, aad-login, API, WebSockets) goes to that backend's prefix.
        if (backend) setSelectedBackend(backend);
        // Fetch a fresh CSRF cookie and token for this backend before POSTing.
        const csrf = await dispatch(requestLoginCsrfToken(undefined, { forceRefetch: true, subscribe: false })).unwrap();
        setCsrfToken(csrf.data.csrf_token);
        const result = await aadLogin({ aadLogin: { id_token: idToken, nonce_secret: nonceSecret } }).unwrap();
        const accessToken = result.data.access;
        if (!accessToken) {
          throw new Error("aad-login response missing access token");
        }
        if (result.data.csrf_token) {
          setCsrfToken(result.data.csrf_token);
        }
        dispatch(authActions.setAccessToken(accessToken));
      } catch (error: unknown) {
        // Never keep a backend chosen for a sign-in that did not complete.
        if (isRouterMode()) clearSelectedBackend();
        const message = getApiErrorMessage(
          error,
          "We could not complete sign-in. Please try again or contact your administrator.",
        );
        dispatch(authActions.setError(message));
        throw error;
      } finally {
        dispatch(authActions.setLogging(false));
      }
    },
    [dispatch, aadLogin],
  );

  const loginToBackend = useCallback(
    async (idToken: string, nonceSecret: string) => {
      if (!isRouterMode()) {
        await completeLogin(idToken, nonceSecret, null);
        return;
      }
      // Router mode: ask the Router which workspace backend owns this user before talking to it.
      dispatch(authActions.setLogging(true));
      dispatch(authActions.setError(null));
      let route;
      try {
        route = await resolveUserRoute(idToken);
      } catch (error: unknown) {
        clearSelectedBackend();
        dispatch(
          authActions.setError(
            getApiErrorMessage(error, "We could not complete sign-in. Please try again or contact your administrator."),
          ),
        );
        dispatch(authActions.setLogging(false));
        throw error;
      }
      if (route.kind === "choose") {
        // Several workspaces: wait for the user to pick one (chooseBackend).
        pendingLogin = { idToken, nonceSecret, choices: route.choices };
        dispatch(authActions.setBackendChoices(route.choices));
        dispatch(authActions.setLogging(false));
        return;
      }
      setAvailableBackends([]);
      await completeLogin(idToken, nonceSecret, route.backend);
    },
    [dispatch, completeLogin],
  );

  /** Finishes a sign-in that waits for a workspace choice. */
  const chooseBackend = useCallback(
    async (backend: RoutedBackend) => {
      const pending = pendingLogin;
      // Only a workspace the Router offered for this sign-in can be chosen.
      const offered = pending?.choices.find((c) => c.prefix === backend.prefix);
      pendingLogin = null;
      dispatch(authActions.setBackendChoices(null));
      if (!pending || !offered) {
        dispatch(authActions.setError("This sign-in has expired. Please sign in again."));
        return;
      }
      setPreferredBackendPrefix(offered.prefix);
      setAvailableBackends(pending.choices);
      try {
        await completeLogin(pending.idToken, pending.nonceSecret, offered);
      } catch {
        // completeLogin already reports the failure to the user.
      }
    },
    [dispatch, completeLogin],
  );

  /** Abandons a sign-in that waits for a workspace choice. */
  const cancelBackendChoice = useCallback(() => {
    pendingLogin = null;
    clearSelectedBackend();
    dispatch(authActions.setBackendChoices(null));
  }, [dispatch]);

  const autoLogin = useCallback(async () => {
    if (autoLoginStarted) return;
    if (!hasLoginNonceSecret()) return;
    autoLoginStarted = true;
    try {
      const credentials = takeLoginCredentials();
      if (!credentials) {
        dispatch(authActions.setError("Microsoft sign-in was not completed. Please try again."));
        return;
      }
      const account = instance.getActiveAccount() ?? instance.getAllAccounts()[0];
      if (account) instance.setActiveAccount(account);
      await loginToBackend(credentials.idToken, credentials.nonceSecret);
    } catch {
      // loginToBackend already reports the backend failure to the user.
    } finally {
      autoLoginStarted = false;
    }
  }, [dispatch, instance, loginToBackend]);

  const handleManualLogin = useCallback(async () => {
    dispatch(authActions.setError(null));
    dispatch(authActions.setLogging(true));
    // Reset flag so post-redirect autoLogin can run after returning from Microsoft.
    autoLoginStarted = false;

    try {
      resetAutoLoginState();
      stubSession.clear(); // a Microsoft sign-in replaces any developer stub persona session
      const nonce = await createLoginNonce();
      await instance.loginRedirect({
        scopes: ["openid", "profile", "offline_access"],
        loginHint: getLoginHint(instance),
        redirectUri: REDIRECT_URI,
        nonce,
      });
    } catch (error: unknown) {
      resetAutoLoginState();
      dispatch(authActions.setLogging(false));

      if (
        error instanceof AuthError &&
        error.errorCode === "interaction_in_progress"
      ) {
        dispatch(
          authActions.setError(
            "Microsoft sign-in is still being initialized. Please try again in a moment.",
          ),
        );
        return;
      }
      dispatch(
        authActions.setError(
          "Unable to start Microsoft sign-in. Check your connection and try again.",
        ),
      );
    }
  }, [dispatch, instance]);

  return { autoLogin, handleManualLogin, loginToBackend, chooseBackend, cancelBackendChoice };
}

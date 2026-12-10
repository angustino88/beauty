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
  BackendRoutingError,
  clearSelectedBackend,
  isRouterMode,
  resolveBackendsForIdToken,
  setSelectedBackend,
  type RoutedBackend,
} from "@/shared/lib/backendTarget";
import {
  clearPendingSelection,
  savePendingSelection,
  takePendingCredentials,
} from "../session/pendingBackendSelection";

/** `signed-in`: the backend issued an access token. `select-backend`: go to `/login/backend-select`. */
export type LoginOutcome = "signed-in" | "select-backend";

const SIGN_IN_FAILED = "We could not complete sign-in. Please try again or contact your lab administrator.";
export const SIGN_IN_AGAIN =
  "Your Microsoft sign-in can only be used once. Please sign in again to choose a backend.";

function loginErrorMessage(error: unknown): string {
  if (error instanceof BackendRoutingError) return error.message;
  return getApiErrorMessage(error, SIGN_IN_FAILED);
}

const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI as string;

// Module-level flag prevents concurrent autoLogin calls.
// Survives React StrictMode double-mount. Resets on full page reload.
let autoLoginStarted = false;

export function resetAutoLoginState(): void {
  autoLoginStarted = false;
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

  /** CSRF token, then `POST aad-login` on the current backend (the selected prefix in router mode). */
  const exchangeWithBackend = useCallback(
    async (idToken: string, nonceSecret: string) => {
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
    },
    [dispatch, aadLogin],
  );

  /**
   * Router mode: asks the Tenant Resolver which backends the user may use. One backend is chosen at once; with
   * several the credentials wait for {@link selectBackend}. Direct mode: signs in to `VITE_API_URL`.
   */
  const loginToBackend = useCallback(
    async (idToken: string, nonceSecret: string): Promise<LoginOutcome> => {
      dispatch(authActions.setLogging(true));
      dispatch(authActions.setError(null));
      try {
        if (isRouterMode()) {
          clearPendingSelection();
          clearSelectedBackend();
          const mappings = await resolveBackendsForIdToken(idToken);
          if (mappings.length > 1) {
            savePendingSelection(mappings, idToken, nonceSecret);
            return "select-backend";
          }
          setSelectedBackend(mappings[0]);
        }
        await exchangeWithBackend(idToken, nonceSecret);
        return "signed-in";
      } catch (error: unknown) {
        // Never keep a backend chosen for a sign-in that did not complete.
        if (isRouterMode()) clearSelectedBackend();
        dispatch(authActions.setError(loginErrorMessage(error)));
        throw error;
      } finally {
        dispatch(authActions.setLogging(false));
      }
    },
    [dispatch, exchangeWithBackend],
  );

  /**
   * Router mode, several backends: signs in to the one the user picked. The pending credentials are used once;
   * if this fails the user has to sign in with Microsoft again.
   */
  const selectBackend = useCallback(
    async (backend: RoutedBackend): Promise<void> => {
      dispatch(authActions.setError(null));
      const credentials = takePendingCredentials();
      if (!credentials) {
        dispatch(authActions.setError(SIGN_IN_AGAIN));
        throw new Error(SIGN_IN_AGAIN);
      }
      dispatch(authActions.setLogging(true));
      try {
        setSelectedBackend(backend);
        await exchangeWithBackend(credentials.idToken, credentials.nonceSecret);
        clearPendingSelection();
      } catch (error: unknown) {
        clearSelectedBackend();
        dispatch(authActions.setError(`${loginErrorMessage(error)} ${SIGN_IN_AGAIN}`));
        throw error;
      } finally {
        dispatch(authActions.setLogging(false));
      }
    },
    [dispatch, exchangeWithBackend],
  );

  const autoLogin = useCallback(async (): Promise<LoginOutcome | null> => {
    if (autoLoginStarted) return null;
    if (!hasLoginNonceSecret()) return null;
    autoLoginStarted = true;
    try {
      const credentials = takeLoginCredentials();
      if (!credentials) {
        dispatch(authActions.setError("Microsoft sign-in was not completed. Please try again."));
        return null;
      }
      const account = instance.getActiveAccount() ?? instance.getAllAccounts()[0];
      if (account) instance.setActiveAccount(account);
      return await loginToBackend(credentials.idToken, credentials.nonceSecret);
    } catch {
      // loginToBackend already reports the backend failure to the user.
      return null;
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
      clearPendingSelection();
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

  return { autoLogin, handleManualLogin, loginToBackend, selectBackend };
}

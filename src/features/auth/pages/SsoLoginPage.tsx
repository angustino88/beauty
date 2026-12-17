import { lazy, Suspense, useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMsal } from "@azure/msal-react";
import { InteractionStatus } from "@azure/msal-browser";
import { CustomerServiceOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button, Card, Spin } from "antd";
import { useAppDispatch, useAppSelector } from "@/app/store";
import { LogoBosch } from "@/components/svg";
import { resolveHelpUrl } from "@/shared/config/env";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { PixelAuthArt, PixelLoader, usePixelBuddyEnabled } from "@/features/pixel-buddy";
import { authActions } from "../authSlice";
import { meActions, meFromUser } from "../meSlice";
import { useGetMeQuery } from "../api";
import { useLogin } from "../hooks/useLogin";
import { resolveUserDisplayName } from "../utils/displayName";
import { sanitizeReturnPath } from "../utils/returnPath";
import WorkspaceSelect from "./WorkspaceSelect";
import lockImage from "@/assets/lock.svg";
import styles from "./SsoLoginPage.module.css";
import { resolveStubEntraUrl } from "../dev/stubPersonaLogin";

// Development only: `import.meta.env.DEV` is false in production builds, so this chunk is never loaded there.
const STUB_ENTRA_URL = import.meta.env.DEV ? resolveStubEntraUrl() : null;
const DevPersonaLogin = import.meta.env.DEV ? lazy(() => import("../dev/DevPersonaLogin")) : null;

const RETURN_TO_KEY = "lm:returnTo";

/**
 * Thin UI shell — all login logic lives in useLogin hook.
 * The redirect result is exchanged once with the backend after MSAL finishes.
 */
export default function SsoLoginPage() {
  useDocumentTitle("Sign in");
  const { inProgress, instance, accounts } = useMsal();
  const dispatch = useAppDispatch();
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const bootstrapStatus = useAppSelector((state) => state.auth.bootstrapStatus);
  const authError = useAppSelector((state) => state.auth.error);
  const logging = useAppSelector((state) => state.auth.logging);
  const backendChoices = useAppSelector((state) => state.auth.backendChoices);
  const navigate = useNavigate();
  const location = useLocation();
  const helpUrl = resolveHelpUrl();
  const showBuddy = usePixelBuddyEnabled();

  const { autoLogin, handleManualLogin, chooseBackend, cancelBackendChoice, loginToBackend } = useLogin();
  const { data: meData, isLoading: isMeLoading } = useGetMeQuery(undefined, {
    skip: !isLoggedIn || bootstrapStatus !== "authenticated",
  });

  const resolveReturnPath = useCallback(() => {
    const stateObj = location.state as {
      from?: { pathname?: string; search?: string; hash?: string };
    } | null;
    const from = stateObj?.from;
    const fromPath = from?.pathname
      ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
      : null;
    const stored = sessionStorage.getItem(RETURN_TO_KEY);
    return sanitizeReturnPath(fromPath || stored);
  }, [location.state]);

  const msalBusy =
    inProgress === InteractionStatus.HandleRedirect ||
    inProgress === InteractionStatus.Startup ||
    inProgress === InteractionStatus.AcquireToken;
  const isLoading =
    logging ||
    msalBusy ||
    bootstrapStatus === "loading" ||
    (isLoggedIn && isMeLoading);

  useEffect(() => {
    dispatch(authActions.setError(null));
  }, [dispatch]);

  useEffect(() => {
    if (!meData) return;
    const user = meData.data;
    const msalAccount = instance.getActiveAccount() ?? accounts[0];
    dispatch(
      meActions.setMe({
        ...meFromUser(user),
        displayName: resolveUserDisplayName(user.display_name, user.username, msalAccount?.name),
      }),
    );
    const returnPath = resolveReturnPath();
    sessionStorage.removeItem(RETURN_TO_KEY);
    navigate(returnPath, { replace: true });
  }, [meData, dispatch, navigate, resolveReturnPath, instance, accounts]);

  useEffect(() => {
    if (isLoggedIn || bootstrapStatus === "loading") return;
    if (inProgress === InteractionStatus.None) {
      void autoLogin();
    }
    // Only run when inProgress transitions to None (startup done, redirect processed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inProgress, bootstrapStatus, isLoggedIn]);

  const choosingWorkspace = !!backendChoices && backendChoices.length > 1 && !isLoading;

  return (
    <main className={styles.page}>
      <Card className={`${styles.card} ${choosingWorkspace ? styles.cardWide : ""}`}>
        <div className={styles.logoBrand}>
          <LogoBosch />
        </div>

        <div className={styles.divider} />

        {choosingWorkspace ? (
          <WorkspaceSelect
            choices={backendChoices}
            onChoose={(backend) => void chooseBackend(backend)}
            onCancel={cancelBackendChoice}
          />
        ) : authError && !isLoading ? (
          <div className={styles.restrictedContent}>
            {showBuddy ? (
              <PixelAuthArt scene="accessDenied" />
            ) : (
              <div className={styles.restrictedIcon} aria-hidden="true">
                <img className={styles.lockImage} src={lockImage} alt="" />
              </div>
            )}
            <h1 className={styles.restrictedTitle}>Sign-in failed</h1>
            <p className={styles.restrictedDescription} role="alert">{authError}</p>
            <div className={styles.contentDivider} />
            <Button
              className={styles.tryAgainButton}
              icon={<ReloadOutlined />}
              onClick={() => void handleManualLogin()}
            >
              Try Again
            </Button>
            <div className={styles.helpFooter}>
              <CustomerServiceOutlined />
              {helpUrl ? (
                <>
                  <span>Need help?</span>
                  <a href={helpUrl} target="_blank" rel="noopener noreferrer">
                    View instructions
                  </a>
                </>
              ) : (
                <span>Need help? Contact your lab administrator.</span>
              )}
            </div>
          </div>
        ) : (
          <>
            <PixelAuthArt />
            <h1 className={styles.subtitle}>
              Sign in with your Bosch account to continue
            </h1>
            <div className={styles.actionArea}>
              {isLoading ? (
                showBuddy ? (
                  <PixelLoader label="Signing in with Microsoft..." quip="Pip is holding the door for you." />
                ) : (
                  <Spin size="large" description="Signing in with Microsoft..." />
                )
              ) : (
                <Button
                  type="primary"
                  size="large"
                  block
                  onClick={() => void handleManualLogin()}
                >
                  Log In
                </Button>
              )}
            </div>
            {DevPersonaLogin && STUB_ENTRA_URL && (
              <Suspense fallback={null}>
                <DevPersonaLogin stubUrl={STUB_ENTRA_URL} disabled={isLoading} onToken={loginToBackend} />
              </Suspense>
            )}
          </>
        )}
      </Card>
    </main>
  );
}

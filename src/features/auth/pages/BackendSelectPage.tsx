import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RightOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button, Card, Spin } from "antd";
import { useAppDispatch, useAppSelector } from "@/app/store";
import { LogoBosch } from "@/components/svg";
import type { RoutedBackend } from "@/shared/lib/backendTarget";
import { authActions } from "../authSlice";
import { useLogin } from "../hooks/useLogin";
import { clearPendingSelection, getPendingSelection } from "../session/pendingBackendSelection";
import { useLoginStyles, PAGE_STYLE, DIVIDER_STYLE } from "./SsoLoginPage.styles";

/**
 * Router mode: the Tenant Resolver returned several backends for the user. The user picks one; the pending
 * Microsoft credentials are then exchanged with that backend (once). `/login` loads the profile and continues
 * to the page the user wanted.
 */
export default function BackendSelectPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { styles } = useLoginStyles();
  const { selectBackend, handleManualLogin } = useLogin();
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const authError = useAppSelector((state) => state.auth.error);
  const logging = useAppSelector((state) => state.auth.logging);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [pending, setPending] = useState(() => getPendingSelection());

  useEffect(() => {
    if (isLoggedIn) {
      navigate("/login", { replace: true });
    } else if (!pending) {
      navigate("/login", { replace: true });
    }
  }, [isLoggedIn, pending, navigate]);

  const sorted = useMemo(
    () => [...(pending?.mappings ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [pending],
  );

  if (!pending) return null;

  const onSelect = async (backend: RoutedBackend) => {
    setChoosing(backend.prefix);
    try {
      await selectBackend(backend);
      navigate("/login", { replace: true });
    } catch {
      // The error is shown below; the credentials are spent, so the list is locked.
      setPending(getPendingSelection());
    } finally {
      setChoosing(null);
    }
  };

  const signInAgain = () => {
    clearPendingSelection();
    dispatch(authActions.setError(null));
    void handleManualLogin();
  };

  const cancel = () => {
    clearPendingSelection();
    dispatch(authActions.setError(null));
    navigate("/login", { replace: true });
  };

  const locked = pending.locked;

  return (
    <div style={PAGE_STYLE}>
      <Card className={styles.card}>
        <div className={styles.logoBrand}>
          <LogoBosch />
        </div>
        <div style={DIVIDER_STYLE} />

        <div className={styles.title}>Choose a backend</div>
        <div className={styles.subtitle}>
          Your account has access to several LabMango backends. Pick the one to work with in this session.
        </div>

        <div className={styles.backendList} role="list" aria-busy={logging}>
          {sorted.map((backend) => (
            <Button
              key={backend.prefix}
              role="listitem"
              className={styles.backendOption}
              disabled={locked || (logging && choosing !== backend.prefix)}
              onClick={() => void onSelect(backend)}
            >
              <span>
                <div className={styles.backendName}>{backend.name}</div>
                <div className={styles.backendKey}>{backend.backendId}</div>
              </span>
              {choosing === backend.prefix ? <Spin size="small" /> : <RightOutlined />}
            </Button>
          ))}
        </div>

        {authError ? (
          <div className={styles.errorBox} role="alert">{authError}</div>
        ) : null}

        <div className={styles.contentDivider} />
        {locked ? (
          <Button className={styles.tryAgainButton} icon={<ReloadOutlined />} onClick={signInAgain}>
            Sign in again
          </Button>
        ) : (
          <Button type="link" block onClick={cancel} disabled={logging}>
            Cancel
          </Button>
        )}
      </Card>
    </div>
  );
}

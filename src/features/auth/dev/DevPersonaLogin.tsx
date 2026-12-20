import { useEffect, useState } from "react";
import { Alert, Spin, Tag, Typography, theme } from "@/components/ui/controls";
import {
  fetchStubPersonas,
  mintStubIdToken,
  personaKeyFromHostname,
  sortPersonas,
  stubSession,
  type StubPersona,
} from "./stubPersonaLogin";

const ROLE_LABEL: Record<string, { label: string; color: string }> = {
  admin: { label: "Admin · approver", color: "purple" },
  coord: { label: "Coordinator", color: "blue" },
  storekeeper: { label: "+ Storekeeper", color: "gold" },
  finance: { label: "+ Finance", color: "cyan" },
  member: { label: "Member", color: "default" },
  "": { label: "No role", color: "default" },
};

interface Props {
  stubUrl: string;
  disabled: boolean;
  onToken: (idToken: string, nonceSecret: string) => Promise<void>;
}

/**
 * Development only: sign in as a stub persona. Rendered only under `npm run dev` with VITE_STUB_ENTRA_URL set,
 * and the token still goes through the backend's normal /api/aad-login validation.
 */
export default function DevPersonaLogin({ stubUrl, disabled, onToken }: Props) {
  const [personas, setPersonas] = useState<StubPersona[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const hostPersona = personaKeyFromHostname(window.location.hostname);

  useEffect(() => {
    let cancelled = false;
    fetchStubPersonas(stubUrl)
      .then((list) => !cancelled && setPersonas(sortPersonas(list)))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
    };
  }, [stubUrl]);

  const signIn = async (key: string) => {
    setBusy(key);
    setError(null);
    try {
      const minted = await mintStubIdToken(stubUrl, key);
      stubSession.set(key);
      await onToken(minted.id_token, minted.nonce_secret);
    } catch (e: unknown) {
      stubSession.clear();
      // A refused aad-login is already shown by the login page; only report issuer failures here.
      if (!(e && typeof e === "object" && "status" in e)) setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const { token } = theme.useToken();

  return (
    <section aria-label="Developer sign-in" style={{ marginTop: 24, textAlign: "left" }}>
      <Typography.Text type="secondary" strong>
        Developer sign-in (stub personas)
      </Typography.Text>
      {error && <Alert style={{ marginTop: 8 }} type="warning" showIcon message={error} />}
      {hostPersona && personas && !personas.some((p) => p.key === hostPersona) && (
        <Alert style={{ marginTop: 8 }} type="info" showIcon message={`No persona named "${hostPersona}".`} />
      )}
      <div role="list" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
        {personas?.map((p) => {
          const role = ROLE_LABEL[p.labs_role] ?? { label: p.labs_role, color: "default" };
          const note = !p.active ? "inactive" : !p.bound ? "binds on first login" : null;
          const isHost = p.key === hostPersona;
          const isBusy = busy === p.key;
          const isDisabled = disabled || (busy !== null && !isBusy);
          return (
            <button
              key={p.key}
              type="button"
              role="listitem"
              className="dev-persona-row"
              data-host={isHost || undefined}
              disabled={isDisabled}
              onClick={() => void signIn(p.key)}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) auto",
                alignItems: "center",
                columnGap: 12,
                width: "100%",
                padding: "8px 12px",
                textAlign: "left",
                font: "inherit",
                color: token.colorText,
                background: isHost ? token.colorPrimaryBg : token.colorBgContainer,
                border: `1px solid ${isHost ? token.colorPrimary : token.colorBorder}`,
                borderRadius: token.borderRadius,
                cursor: isDisabled ? "not-allowed" : "pointer",
                opacity: isDisabled && !isBusy ? 0.55 : 1,
              }}
            >
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0, lineHeight: 1.3 }}>
                <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {p.name}
                </span>
                <span style={{ fontSize: 'var(--lm-text-xs)', color: token.colorTextSecondary }}>{p.username}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", gap: 4 }}>
                {isBusy && <Spin size="small" />}
                {note && <Tag style={{ margin: 0 }}>{note}</Tag>}
                {p.backend !== "workspace_a" && <Tag style={{ margin: 0 }}>{p.backend}</Tag>}
                <Tag color={role.color} style={{ margin: 0 }}>
                  {role.label}
                </Tag>
                {(p.extra_labs_roles ?? []).map((extra) => {
                  const tag = ROLE_LABEL[extra] ?? { label: `+ ${extra}`, color: "default" };
                  return (
                    <Tag key={extra} color={tag.color} style={{ margin: 0 }}>
                      {tag.label}
                    </Tag>
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>
      <style>{`
        .dev-persona-row:not(:disabled):hover { border-color: ${token.colorPrimary} !important; background: ${token.colorPrimaryBgHover} !important; }
        .dev-persona-row:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
      `}</style>
    </section>
  );
}

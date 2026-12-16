import { useEffect, useState } from "react";
import { Alert, Button, Space, Tag, Typography } from "antd";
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

  return (
    <section aria-label="Developer sign-in" style={{ marginTop: 24, textAlign: "left" }}>
      <Typography.Text type="secondary" strong>
        Developer sign-in (stub personas)
      </Typography.Text>
      {error && <Alert style={{ marginTop: 8 }} type="warning" showIcon message={error} />}
      {hostPersona && personas && !personas.some((p) => p.key === hostPersona) && (
        <Alert style={{ marginTop: 8 }} type="info" showIcon message={`No persona named "${hostPersona}".`} />
      )}
      <Space direction="vertical" style={{ width: "100%", marginTop: 8 }} size={4}>
        {personas?.map((p) => {
          const role = ROLE_LABEL[p.labs_role] ?? { label: p.labs_role, color: "default" };
          const note = !p.active ? "inactive" : !p.bound ? "binds on first login" : null;
          return (
            <Button
              key={p.key}
              block
              type={p.key === hostPersona ? "primary" : "default"}
              loading={busy === p.key}
              disabled={disabled || (busy !== null && busy !== p.key)}
              onClick={() => void signIn(p.key)}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <span>
                {p.name} <Typography.Text type="secondary">({p.username})</Typography.Text>
              </span>
              <span>
                {note && <Tag>{note}</Tag>}
                {p.backend !== "dept_a" && <Tag>{p.backend}</Tag>}
                <Tag color={role.color}>{role.label}</Tag>
                {(p.extra_labs_roles ?? []).map((extra) => {
                  const tag = ROLE_LABEL[extra] ?? { label: `+ ${extra}`, color: "default" };
                  return (
                    <Tag key={extra} color={tag.color}>
                      {tag.label}
                    </Tag>
                  );
                })}
              </span>
            </Button>
          );
        })}
      </Space>
    </section>
  );
}

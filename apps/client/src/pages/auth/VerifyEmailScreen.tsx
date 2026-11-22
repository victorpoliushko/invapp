import { useEffect, useState } from "react";
import { useAuth } from "../../AuthContext";
import { useEmailVerification } from "../../context/EmailVerificationContext";
import "./LoginPage.css";
import "../vault/VaultScreen.css";

const POLL_MS = 5000;

export function VerifyEmailScreen() {
  const { logout } = useAuth();
  const { email, refresh, resend } = useEmailVerification();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => refresh().catch(() => {}), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const handleResend = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await resend();
      setMessage("Sent. Check your inbox and spam folder.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">Confirm your email</h1>
        <p className="vault-text">
          We sent a link to <strong>{email}</strong>. Open it to start using Invapp. This page continues on its own once
          you've confirmed.
        </p>
        {message && <p className="vault-text">{message}</p>}
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={handleResend} disabled={busy}>
            {busy ? "Sending…" : "Resend email"}
          </button>
          <button className="btn btn-primary" onClick={() => refresh().catch(() => {})}>
            I've confirmed
          </button>
        </div>
        <p className="auth-switch">
          Wrong email?{" "}
          <button className="link-button" onClick={logout}>
            Log out
          </button>
        </p>
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import { useEmailVerification } from "../../context/EmailVerificationContext";
import { API_BASE_URL } from "../../config";
import "./LoginPage.css";
import "../vault/VaultScreen.css";

type State = "verifying" | "done" | "failed";

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { userId } = useAuth();
  const { refresh } = useEmailVerification();
  const [state, setState] = useState<State>(token ? "verifying" : "failed");
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    fetch(`${API_BASE_URL}/auth-v2/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setState("done");
        if (userId) await refresh().catch(() => {});
      })
      .catch(() => setState("failed"));
  }, [token, userId, refresh]);

  return (
    <section className="auth-page">
      <div className="auth-card">
        {state === "verifying" && <h1 className="auth-title">Confirming…</h1>}
        {state === "done" && (
          <>
            <h1 className="auth-title">Email confirmed</h1>
            <p className="vault-text">Thanks! Your account is ready.</p>
            <div className="modal-actions">
              <Link className="btn btn-primary" to={userId ? "/main" : "/login"}>
                {userId ? "Continue" : "Log in"}
              </Link>
            </div>
          </>
        )}
        {state === "failed" && (
          <>
            <h1 className="auth-title">Link not valid</h1>
            <p className="vault-text">
              This link is invalid or has expired. Log in and use "Resend email" to get a new one.
            </p>
            <div className="modal-actions">
              <Link className="btn btn-primary" to={userId ? "/main" : "/login"}>
                {userId ? "Continue" : "Log in"}
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

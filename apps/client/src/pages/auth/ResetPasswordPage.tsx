import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import "./LoginPage.css";
import "../../App.css";
import { API_BASE_URL } from "../../config";

const MIN_LENGTH = 8;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = confirm !== "" && password !== confirm;
  const canSubmit = token !== "" && password.length >= MIN_LENGTH && password === confirm && !loading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/auth-v2/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      if (res.status === 400) throw new Error("This reset link is invalid or has expired.");
      if (!res.ok) throw new Error("Couldn't reset the password. Please try again.");
      navigate("/login", { replace: true, state: { passwordReset: true } });
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <section className="section-container login-section section-flex-container">
      <div>
        <h2>New password</h2>
        {token === "" ? (
          <p>This reset link is invalid.</p>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>New password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${MIN_LENGTH} characters`} />
            </div>
            <div className="input-group">
              <label>Repeat password</label>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <div className="buttons">
              {mismatch && <p>Passwords don't match.</p>}
              {error && <p>{error}</p>}
              <button className="signin-button" type="submit" disabled={!canSubmit}>
                {loading ? "Saving..." : "Set new password"}
              </button>
            </div>
          </form>
        )}
        <p className="auth-switch">
          <Link to="/forgot-password">Send a new link</Link>
        </p>
      </div>
    </section>
  );
}

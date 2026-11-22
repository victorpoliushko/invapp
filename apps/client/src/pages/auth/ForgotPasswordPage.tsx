import { useState } from "react";
import { Link } from "react-router-dom";
import "./LoginPage.css";
import "../../App.css";
import { API_BASE_URL } from "../../config";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/auth-v2/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error();
      setSent(true);
    } catch {
      setError("Couldn't send the email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="section-container login-section section-flex-container">
      <div>
        <h2>Reset password</h2>
        {sent ? (
          <p>If an account exists for {email}, we sent a link to reset the password. It works for 1 hour.</p>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="buttons">
              {error && <p>{error}</p>}
              <button className="signin-button" type="submit" disabled={loading || !email}>
                {loading ? "Sending..." : "Send reset link"}
              </button>
            </div>
          </form>
        )}
        <p className="auth-switch">
          <Link to="/login">Back to login</Link>
        </p>
      </div>
    </section>
  );
}

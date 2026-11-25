import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "./LoginPage.css";
import "../../App.css";
import { useAuth } from "../../AuthContext";
import { API_BASE_URL } from "../../config";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const passwordReset = (useLocation().state as { passwordReset?: boolean } | null)?.passwordReset;
  const [successMessage, setSuccessMessage] = useState<string | null>(
    passwordReset ? "Password updated. Log in with your new password." : null,
  );

  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/auth-v2/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        throw new Error(`Login failed: ${response.status}`);
      }

      const data = await response.json();

      login(data.userId, data.accessToken, data.refreshToken);

      setSuccessMessage(
        "You are successfully logged in. Redirecting to the main page...",
      );

      setTimeout(() => {
        navigate("/main", { replace: true });
      }, 3000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handeGoogleLogin = () => {
    window.location.href = `${API_BASE_URL}/auth-v2/google/login`;
  };

  return (
    <section className="section-container login-section section-flex-container">
      <div>
        <h2>Login</h2>
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="buttons">
            <button className="signin-button"  type="button" onClick={handeGoogleLogin}>
              Log in with Google
            </button>
            

            {error && <p>{error}</p>}
            {successMessage && (
              <p style={{ color: "green" }}>{successMessage}</p>
            )}
            <button className="signin-button" type="submit" disabled={loading}>
              {loading ? "Logging in..." : "Login"}
            </button>
          </div>
        </form>
        <p className="auth-switch">
          <Link to="/forgot-password">Forgot password?</Link>
        </p>
        <p className="auth-switch">
          Don't have an account? <Link to="/register">Create one</Link>
        </p>
      </div>
    </section>
  );
}

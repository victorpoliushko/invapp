import { Link } from "react-router-dom";
import "./footer.css";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-content">
        <span className="footer-copyright">© {year} Victor Poliushko</span>
        <Link to="/privacy" className="footer-link">Privacy</Link>
        <Link to="/terms" className="footer-link">Terms</Link>
      </div>
    </footer>
  );
}

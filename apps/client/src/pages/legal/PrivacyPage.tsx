import { Link } from "react-router-dom";
import "./Legal.css";
import { CONTACT_EMAIL, EFFECTIVE_DATE, OPERATOR } from "./legal";

export default function PrivacyPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

  return (
    <section className="section-container legal-page">
      <h1>Privacy Policy</h1>
      <p className="legal-updated">Effective {EFFECTIVE_DATE}</p>

      <p>
        Invapp is a personal dashboard for tracking what you own. This policy explains what data we collect, why, and
        what you can do about it. Invapp is run by {OPERATOR}, an individual based in Ukraine ("we", "us"). Contact: {mail}.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> email, username and, if you add it, phone number. Your password is stored only as a one-way hash.</li>
        <li><strong>Google sign-in:</strong> if you log in with Google, we receive your name and email from Google. We get nothing else from your Google account.</li>
        <li>
          <strong>Your holdings:</strong> what you add to portfolios. Amounts (quantities, prices, values, rent, cash,
          goals, coupon rates) are encrypted on your device before they reach us. Names, tickers, ISINs, property
          details, currencies and dates are stored readable so the app can fetch prices and show your assets.
        </li>
        <li><strong>Preferences:</strong> your default currency and storage mode.</li>
        <li><strong>Technical logs:</strong> when your device talks to our server, we log the request, time, IP address and browser or app version, to keep the service secure and fix errors.</li>
      </ul>
      <p>We do not use analytics, advertising or tracking cookies, and we do not sell or share your data for marketing.</p>

      <h2>How encryption works</h2>
      <ul>
        <li>
          <strong>Standard mode:</strong> we keep the key that decrypts your amounts on our servers, so you can reset
          your password without losing data. This means we are technically able to read your amounts. We do not do so
          except where needed to keep the service running or where the law requires it.
        </li>
        <li>
          <strong>Private mode:</strong> the key is protected by a passphrase only you know. We cannot read your amounts,
          and we cannot recover them if you lose both your passphrase and your recovery key.
        </li>
      </ul>

      <h2>Why we use your data</h2>
      <ul>
        <li>To provide the service you signed up for: your account, portfolios, prices and calculations (performance of a contract).</li>
        <li>To send account emails such as password reset links (performance of a contract).</li>
        <li>To keep the service secure, prevent abuse and fix problems (legitimate interest).</li>
        <li>To meet legal obligations.</li>
      </ul>

      <h2>Who else processes your data</h2>
      <ul>
        <li><strong>Hosting and database provider:</strong> stores the data described above on our behalf.</li>
        <li><strong>Resend:</strong> delivers our emails, so it receives your email address and the message.</li>
        <li><strong>Google:</strong> only if you choose to log in with Google.</li>
        <li>
          <strong>Market data providers</strong> (Finnhub, CoinGecko, National Bank of Ukraine): our server asks them for
          prices and exchange rates by ticker or currency. They do not receive your identity or your amounts.
        </li>
      </ul>
      <p>
        Some of these providers are outside Ukraine and the EU, for example in the United States. Where that happens we
        rely on safeguards such as the EU Standard Contractual Clauses. We may disclose data if the law requires it.
      </p>

      <h2>Data on your device</h2>
      <p>
        The app stores your sign-in tokens and, while you are logged in, your decryption key on your device. It also
        remembers projection chart settings locally. Logging out removes the tokens and key.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account exists. When you delete your account in Settings, your account and all
        portfolios are deleted from our database immediately. Copies in backups and logs are removed within 30 days.
      </p>

      <h2>Your rights</h2>
      <p>
        Under the Law of Ukraine "On Personal Data Protection" and, if you are in the EU or UK, the GDPR, you can ask to
        access, correct, export or delete your data, restrict or object to how we use it, and withdraw consent where we
        rely on it. You can delete your account yourself in Settings; for anything else, email {mail}. We reply within 30 days.
      </p>
      <p>
        You can also complain to the Ukrainian Parliament Commissioner for Human Rights or, in the EU or UK, to your
        local data protection authority.
      </p>

      <h2>Security</h2>
      <p>
        We use encrypted connections (HTTPS), hashed passwords and on-device encryption of amounts. No system is
        perfectly secure, but we work to protect your data and will notify you of a breach that affects you as required by law.
      </p>

      <h2>Children</h2>
      <p>Invapp is not intended for anyone under 18, and we do not knowingly collect their data.</p>

      <h2>Changes</h2>
      <p>
        If we change this policy, we will update the date above and, for significant changes, tell you in the app or by
        email. See also our <Link to="/terms">Terms of Use</Link>.
      </p>
    </section>
  );
}

import { Link } from "react-router-dom";
import "./Legal.css";
import { CONTACT_EMAIL, EFFECTIVE_DATE, OPERATOR } from "./legal";

export default function TermsPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

  return (
    <section className="section-container legal-page">
      <h1>Terms of Use</h1>
      <p className="legal-updated">Effective {EFFECTIVE_DATE}</p>

      <p>
        These terms are an agreement between you and {OPERATOR}, an individual based in Ukraine ("we", "us"), who runs
        Invapp. By creating an account or using Invapp, you agree to them. If you don't agree, please don't use the app.
      </p>

      <h2>The service</h2>
      <p>
        Invapp helps you track your investments and other assets in one place. It is a record-keeping tool. We don't
        hold your money, execute trades or connect to your bank or broker.
      </p>

      <h2>Not financial advice</h2>
      <p>
        Nothing in Invapp is financial, investment, tax or legal advice. Prices and exchange rates come from third parties
        and may be delayed or wrong. Returns, time to cash and projections are estimates based on your inputs and past
        data; they are not promises of future results. Make your own decisions, and talk to a qualified adviser if you need one.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be at least 18 years old.</li>
        <li>Give accurate account details and keep your password private. You are responsible for activity on your account.</li>
        <li>
          In Private mode, only you hold the key to your amounts. If you lose both your passphrase and your recovery key,
          your data cannot be recovered by anyone, including us.
        </li>
      </ul>

      <h2>Acceptable use</h2>
      <p>Don't use Invapp to break the law, access other people's accounts, overload or attack the service, scrape it, or reverse-engineer it except where the law allows.</p>

      <h2>Your data</h2>
      <p>
        You own the data you add. You allow us to store and process it only to run Invapp for you, as described in the{" "}
        <Link to="/privacy">Privacy Policy</Link>. You can delete your account and data at any time in Settings.
      </p>

      <h2>Price</h2>
      <p>
        Invapp is free for now. We may introduce paid plans later; we will tell you in advance, and nothing you already
        use for free will be charged without your agreement.
      </p>

      <h2>Changes and availability</h2>
      <p>
        We may change, pause or stop parts of the service. We aim to keep it available but don't guarantee it will be
        uninterrupted or error-free. If we plan to shut Invapp down, we will give you reasonable notice so you can save your data.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop using Invapp and delete your account at any time. We may suspend or close accounts that break these
        terms, after telling you why where we reasonably can.
      </p>

      <h2>Liability</h2>
      <p>
        Invapp is provided "as is". To the extent the law allows, we are not liable for financial decisions you make based
        on the app, for incorrect third-party data, or for indirect or consequential losses. Nothing in these terms limits
        rights you have as a consumer that cannot be limited by law.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the law of Ukraine, and disputes go to the courts of Ukraine. If you are a consumer
        living elsewhere, you also keep the protection of the mandatory laws of your country and can bring claims there.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        If we change these terms, we will update the date above and, for significant changes, tell you in the app or by
        email before they take effect. Continuing to use Invapp after that means you accept the new terms.
      </p>

      <h2>Contact</h2>
      <p>Questions about these terms: {mail}.</p>
    </section>
  );
}

import { useEffect, useState } from "react";
import { Body, Button, Card, Screen, TextLink, Title } from "../components/ui";
import { useAccount } from "../context/AccountContext";
import { useAuth } from "../context/AuthContext";

const POLL_MS = 5000;

export default function VerifyEmailScreen() {
  const { logout } = useAuth();
  const { account, refresh, resendVerification } = useAccount();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => refresh().catch(() => {}), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const resend = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await resendVerification();
      setMessage("Sent. Check your inbox and spam folder.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen centered>
      <Card>
        <Title>Confirm your email</Title>
        <Body>
          We sent a link to {account?.email}. Open it to start using Invapp. This screen continues on its own once you've
          confirmed.
        </Body>
        {message ? <Body>{message}</Body> : null}
        <Button title="Resend email" variant="secondary" onPress={resend} loading={busy} />
        <Button title="I've confirmed" onPress={() => refresh().catch(() => {})} />
      </Card>
      <TextLink title="Wrong email? Log out" onPress={logout} />
    </Screen>
  );
}

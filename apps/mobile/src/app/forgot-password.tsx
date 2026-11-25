import { useState } from "react";
import { router } from "expo-router";
import { Body, Button, Card, ErrorText, Field, Screen, TextLink, Title } from "../components/ui";
import { publicPost } from "../lib/api";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await publicPost("/auth-v2/forgot-password", { email: email.trim().toLowerCase() });
      if (!res.ok) throw new Error();
      setSent(true);
    } catch {
      setError("Couldn't send the email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen centered>
      <Card>
        <Title>Reset password</Title>
        {sent ? (
          <Body>If an account exists for {email}, we sent a link to reset the password. It works for 1 hour.</Body>
        ) : (
          <>
            <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Button title="Send reset link" onPress={submit} loading={loading} disabled={!email} />
          </>
        )}
      </Card>
      <TextLink title="Back to login" onPress={() => router.back()} />
    </Screen>
  );
}

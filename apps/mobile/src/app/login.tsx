import { useState } from "react";
import { router } from "expo-router";
import { Button, Card, ErrorText, Field, Screen, TextLink, Title } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { SocialSignIn } from "../components/SocialSignIn";

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <Screen centered>
      <Card>
        <Title>Log in</Title>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Log in" onPress={submit} loading={loading} disabled={!email || !password} />
        <TextLink title="Forgot password?" onPress={() => router.push("/forgot-password")} />
        <SocialSignIn />
      </Card>
      <TextLink title="Don't have an account? Create one" onPress={() => router.push("/register")} />
    </Screen>
  );
}

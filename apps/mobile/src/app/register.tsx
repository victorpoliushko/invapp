import { useState } from "react";
import { Linking, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { Button, Card, ErrorText, Field, Screen, TextLink, Title } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { SocialSignIn } from "../components/SocialSignIn";
import { WEB_URL } from "../lib/config";
import { colors, font } from "../theme";

const MIN_PASSWORD = 8;

export default function RegisterScreen() {
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = confirm !== "" && password !== confirm;
  const canSubmit = username.trim() !== "" && email.trim() !== "" && password.length >= MIN_PASSWORD && password === confirm;

  const submit = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      await register({ username: username.trim(), email: email.trim().toLowerCase(), password });
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <Screen centered>
      <Card>
        <Title>Create account</Title>
        <Field label="Username" value={username} onChangeText={setUsername} autoComplete="username" />
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry hint={`At least ${MIN_PASSWORD} characters`} textContentType="newPassword" />
        <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" />
        {mismatch ? <ErrorText>Passwords don't match.</ErrorText> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Create account" onPress={submit} loading={loading} disabled={!canSubmit} />
        <SocialSignIn />
        <Text style={styles.legal}>
          By creating an account, you agree to the{" "}
          <Text style={styles.legalLink} onPress={() => Linking.openURL(`${WEB_URL}/terms`)}>Terms of Use</Text> and{" "}
          <Text style={styles.legalLink} onPress={() => Linking.openURL(`${WEB_URL}/privacy`)}>Privacy Policy</Text>.
        </Text>
      </Card>
      <TextLink title="Already have an account? Log in" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  legal: { color: colors.textSecondary, fontSize: font.label, textAlign: "center", lineHeight: 18 },
  legalLink: { textDecorationLine: "underline" },
});

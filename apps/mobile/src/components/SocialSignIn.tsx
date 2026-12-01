import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { Button, ErrorText } from "./ui";
import { useAuth } from "../context/AuthContext";
import { colors, font, radius, space } from "../theme";

// "Continue with Apple / Google" under the email form on login and register.
export function SocialSignIn() {
  const { loginWithApple, loginWithGoogle } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState<"apple" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    AppleAuthentication.isAvailableAsync()
      .then(setAppleAvailable)
      .catch(() => setAppleAvailable(false));
  }, []);

  const run = async (provider: "apple" | "google", action: () => Promise<void>) => {
    setBusy(provider);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't sign in. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.or}>or</Text>
        <View style={styles.line} />
      </View>
      {appleAvailable ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={radius.md}
          style={styles.apple}
          onPress={() => (busy ? undefined : run("apple", loginWithApple))}
        />
      ) : null}
      <Button
        title="Continue with Google"
        variant="secondary"
        loading={busy === "google"}
        disabled={busy != null}
        onPress={() => run("google", loginWithGoogle)}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  divider: { flexDirection: "row", alignItems: "center", gap: space.sm },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
  or: { color: colors.textTertiary, fontSize: font.label },
  apple: { height: 48 },
});

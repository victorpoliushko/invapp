import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, ErrorText, Field, Loading, Screen, TextLink, Title } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useVault } from "../context/VaultContext";
import { colors, font, radius, space, weight } from "../theme";

const MIN_PASSPHRASE = 8;

const MODES = [
  {
    value: "STANDARD" as const,
    title: "Standard",
    text: "We store your data and keep it safe from being lost. Forgot your password? Reset it and everything is still there.",
  },
  {
    value: "PRIVATE" as const,
    title: "Private",
    text: "Your money stays private. Even we don't know how much you have. You'll need a passphrase, and if you lose it and your recovery key, your data is gone.",
  },
];

export default function VaultScreen() {
  const { status, retry } = useVault();
  const { logout } = useAuth();

  if (status === "idle" || status === "loading") return <Loading />;
  if (status === "error") {
    return (
      <Screen centered>
        <Card>
          <Title>Something went wrong</Title>
          <Body>We couldn't load your encryption settings.</Body>
          <Button title="Try again" onPress={retry} />
        </Card>
        <TextLink title="Log out" onPress={logout} />
      </Screen>
    );
  }
  if (status === "setup") return <SetupForm />;
  return <UnlockForm />;
}

function SetupForm() {
  const { setUpStandard, setUpPrivate } = useVault();
  const [mode, setMode] = useState<"STANDARD" | "PRIVATE">("STANDARD");
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<{ recoveryKey: string; finish: () => Promise<void> } | null>(null);
  const [saved, setSaved] = useState(false);

  const privateValid = passphrase.length >= MIN_PASSPHRASE && passphrase === confirm;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === "STANDARD") await setUpStandard();
      else setRecovery(await setUpPrivate(passphrase));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (recovery) {
    return (
      <Screen centered>
        <Card>
          <Title>Save your recovery key</Title>
          <Body>If you forget your passphrase, this key is the only way to get your data back. Write it down or save it in a password manager.</Body>
          <Text selectable style={styles.recoveryKey}>{recovery.recoveryKey}</Text>
          <Pressable style={styles.check} onPress={() => setSaved((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: saved }}>
            <View style={[styles.checkbox, saved && styles.checkboxOn]} />
            <Text style={styles.checkLabel}>I saved my recovery key</Text>
          </Pressable>
          <Button title="Continue" onPress={recovery.finish} disabled={!saved} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen centered>
      <Card>
        <Title>How should we store your data?</Title>
        <Body>You can change this later in Settings.</Body>
        {MODES.map((m) => (
          <Pressable
            key={m.value}
            onPress={() => setMode(m.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: mode === m.value }}
            style={[styles.mode, mode === m.value && styles.modeSelected]}
          >
            <View style={[styles.radio, mode === m.value && styles.radioOn]} />
            <View style={styles.modeBody}>
              <Text style={styles.modeTitle}>{m.title}</Text>
              <Text style={styles.modeText}>{m.text}</Text>
            </View>
          </Pressable>
        ))}
        {mode === "PRIVATE" ? (
          <>
            <Field label="Passphrase" value={passphrase} onChangeText={setPassphrase} secureTextEntry hint={`At least ${MIN_PASSPHRASE} characters`} />
            <Field label="Repeat passphrase" value={confirm} onChangeText={setConfirm} secureTextEntry />
            {confirm !== "" && passphrase !== confirm ? <ErrorText>Passphrases don't match.</ErrorText> : null}
          </>
        ) : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Continue" onPress={submit} loading={busy} disabled={mode === "PRIVATE" && !privateValid} />
        {busy && mode === "PRIVATE" ? <Body>Securing your key. This can take a few seconds on a phone.</Body> : null}
      </Card>
    </Screen>
  );
}

function UnlockForm() {
  const { unlock, recover } = useVault();
  const { logout } = useAuth();
  const [useRecovery, setUseRecovery] = useState(false);
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await (useRecovery ? recover(secret) : unlock(secret));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen centered>
      <Card>
        <Title>Unlock your data</Title>
        <Body>{useRecovery ? "Enter the recovery key you saved when you set up Private mode." : "Enter your passphrase to decrypt your data on this device."}</Body>
        <Field
          label={useRecovery ? "Recovery key" : "Passphrase"}
          value={secret}
          onChangeText={setSecret}
          secureTextEntry={!useRecovery}
          autoCapitalize={useRecovery ? "characters" : "none"}
          onSubmitEditing={submit}
        />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Unlock" onPress={submit} loading={busy} disabled={!secret} />
        {busy ? <Body>Unlocking. This can take a few seconds on a phone.</Body> : null}
        <TextLink
          title={useRecovery ? "Use passphrase instead" : "Forgot passphrase? Use recovery key"}
          onPress={() => {
            setUseRecovery((v) => !v);
            setSecret("");
            setError(null);
          }}
        />
      </Card>
      <TextLink title="Log out" onPress={logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  mode: {
    flexDirection: "row",
    gap: 12,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.screen,
  },
  modeSelected: { borderColor: colors.primary },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.borderStrong, marginTop: 2 },
  radioOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  modeBody: { flex: 1, gap: 4 },
  modeTitle: { color: colors.text, fontSize: font.title, fontWeight: weight.semiBold },
  modeText: { color: colors.textSecondary, fontSize: font.body, lineHeight: 20 },
  recoveryKey: {
    color: colors.text,
    fontSize: font.title,
    fontFamily: "Courier",
    textAlign: "center",
    padding: space.md,
    backgroundColor: colors.screen,
    borderRadius: radius.sm,
  },
  check: { flexDirection: "row", alignItems: "center", gap: 10 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.borderStrong },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkLabel: { color: colors.text, fontSize: font.body },
});

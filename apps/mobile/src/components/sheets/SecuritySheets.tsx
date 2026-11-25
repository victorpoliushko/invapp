import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, ErrorText, Field } from "../ui";
import { FormActions, formStyles, Sheet } from "../forms";
import { useVault } from "../../context/VaultContext";
import { colors, font, radius, space } from "../../theme";

const MIN_LENGTH = 8;

const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

export function ChangePassphraseSheet({ onClose }: { onClose: () => void }) {
  const { changePassphrase } = useVault();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = confirm !== "" && confirm !== next;
  const canSubmit = current !== "" && next.length >= MIN_LENGTH && confirm === next && !busy;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await changePassphrase(current, next);
      onClose();
    } catch (err) {
      setError(message(err, "Couldn't change the passphrase"));
      setBusy(false);
    }
  };

  return (
    <Sheet title="Change passphrase" onClose={onClose}>
      <Field label="Current passphrase" value={current} onChangeText={setCurrent} secureTextEntry autoFocus />
      <Field
        label="New passphrase"
        value={next}
        onChangeText={setNext}
        secureTextEntry
        hint={`At least ${MIN_LENGTH} characters. Your recovery key keeps working.`}
      />
      <Field label="Confirm new passphrase" value={confirm} onChangeText={setConfirm} secureTextEntry />
      {mismatch ? <ErrorText>Passphrases don't match</ErrorText> : null}
      <FormActions onSubmit={submit} canSubmit={canSubmit} submitting={busy} error={error} />
      {busy ? <Body>This can take a few seconds on a phone.</Body> : null}
    </Sheet>
  );
}

export function SwitchModeSheet({ onClose }: { onClose: () => void }) {
  const { mode } = useVault();
  return mode === "PRIVATE" ? <ToStandard onClose={onClose} /> : <ToPrivate onClose={onClose} />;
}

function ToPrivate({ onClose }: { onClose: () => void }) {
  const { switchToPrivate } = useVault();
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ recoveryKey: string; finish: () => Promise<void> } | null>(null);
  const [saved, setSaved] = useState(false);

  const canSubmit = passphrase.length >= MIN_LENGTH && confirm === passphrase && !busy;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await switchToPrivate(passphrase));
    } catch (err) {
      setError(message(err, "Couldn't switch to private mode"));
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <Sheet title="Save your recovery key" onClose={() => {}}>
        <Body>
          If you forget your passphrase, this key is the only way to get your data back. Write it down or save it in a
          password manager.
        </Body>
        <Text selectable style={styles.recoveryKey}>{result.recoveryKey}</Text>
        <Pressable
          style={styles.check}
          onPress={() => setSaved((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: saved }}
        >
          <View style={[styles.checkbox, saved && styles.checkboxOn]} />
          <Text style={styles.checkLabel}>I saved my recovery key</Text>
        </Pressable>
        <Button
          title="Done"
          disabled={!saved}
          onPress={async () => {
            await result.finish();
            onClose();
          }}
        />
      </Sheet>
    );
  }

  return (
    <Sheet title="Switch to private" onClose={onClose}>
      <Text style={formStyles.text}>
        We'll delete our copy of your key, so only you can see your amounts. You'll enter this passphrase each time you
        open the app.
      </Text>
      <Text style={formStyles.warning}>
        We can't reset this passphrase for you. If you lose it and your recovery key, your data is gone.
      </Text>
      <Field
        label="Passphrase"
        value={passphrase}
        onChangeText={setPassphrase}
        secureTextEntry
        hint={`At least ${MIN_LENGTH} characters`}
        autoFocus
      />
      <Field label="Repeat passphrase" value={confirm} onChangeText={setConfirm} secureTextEntry />
      {confirm !== "" && confirm !== passphrase ? <ErrorText>Passphrases don't match.</ErrorText> : null}
      <FormActions submitTitle="Continue" onSubmit={submit} canSubmit={canSubmit} submitting={busy} error={error} />
      {busy ? <Body>Securing your key. This can take a few seconds on a phone.</Body> : null}
    </Sheet>
  );
}

function ToStandard({ onClose }: { onClose: () => void }) {
  const { switchToStandard } = useVault();
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await switchToStandard(passphrase);
      onClose();
    } catch (err) {
      setError(message(err, "Couldn't switch to standard mode"));
      setBusy(false);
    }
  };

  return (
    <Sheet title="Switch to standard" onClose={onClose}>
      <Text style={formStyles.text}>
        We'll keep a copy of your key, so you won't need a passphrase and can reset your password by email. This also
        means we can see your amounts. Your passphrase and recovery key will stop working.
      </Text>
      <Field label="Current passphrase" value={passphrase} onChangeText={setPassphrase} secureTextEntry autoFocus />
      <FormActions submitTitle="Switch" onSubmit={submit} canSubmit={passphrase !== "" && !busy} submitting={busy} error={error} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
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

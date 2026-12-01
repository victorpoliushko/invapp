import { useState } from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, ErrorText, Label, Title } from "../../components/ui";
import { useAccount } from "../../context/AccountContext";
import { useAuth } from "../../context/AuthContext";
import { useVault } from "../../context/VaultContext";
import { useBiometricLock } from "../../context/BiometricLockContext";
import Constants from "expo-constants";
import { WEB_URL } from "../../lib/config";
import { ChangePassphraseSheet, SwitchModeSheet } from "../../components/sheets/SecuritySheets";
import { colors, font, radius, space, weight } from "../../theme";

const CURRENCIES = ["USD", "EUR", "UAH"];
const SUPPORT_EMAIL = "victor.poliushko@gmail.com";

function reportBug() {
  const subject = encodeURIComponent("Invapp bug report");
  const body = encodeURIComponent(
    `What happened:\n\n\nWhat you expected:\n\n\n---\nApp ${Constants.expoConfig?.version ?? "?"} · ${Platform.OS} ${Platform.Version}`,
  );
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`).catch(() =>
    Alert.alert("Report a bug", `Email us at ${SUPPORT_EMAIL}`),
  );
}

function confirmDestructive(title: string, message: string, action: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: action, style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

export default function SettingsScreen() {
  const { logout } = useAuth();
  const { account, setDefaultCurrency, deleteAccount } = useAccount();
  const { mode } = useVault();
  const biometric = useBiometricLock();
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"mode" | "passphrase" | null>(null);

  const remove = async () => {
    const ok = await confirmDestructive(
      "Delete account?",
      "Your account, portfolios and all assets will be permanently deleted. This can't be undone.",
      "Delete account",
    );
    if (!ok) return;
    try {
      await deleteAccount();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const logOut = async () => {
    if (await confirmDestructive("Log out?", "You'll need to sign in again to see your portfolios.", "Log out")) logout();
  };

  const changeCurrency = (currency: string) => setDefaultCurrency(currency).catch((err) => setError((err as Error).message));

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Title>Settings</Title>
        {error ? <ErrorText>{error}</ErrorText> : null}

        <Card>
          <Label>Account</Label>
          <Row label="Username" value={account?.username ?? "—"} />
          <Row label="Email" value={account?.email ?? "—"} />
        </Card>

        <Card>
          <Label>Preferences</Label>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Currency</Text>
            <View style={styles.segmented}>
              {CURRENCIES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => changeCurrency(c)}
                  style={[styles.segment, account?.defaultCurrency === c && styles.segmentOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: account?.defaultCurrency === c }}
                >
                  <Text style={[styles.segmentText, account?.defaultCurrency === c && styles.segmentTextOn]}>{c}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Card>

        <Card>
          <Label>Security</Label>
          <Row label="Storage mode" value={mode === "PRIVATE" ? "Private" : "Standard"} />
          <LinkRow
            label={mode === "PRIVATE" ? "Switch to standard" : "Switch to private"}
            onPress={() => setSheet("mode")}
          />
          {mode === "PRIVATE" ? <LinkRow label="Change passphrase" onPress={() => setSheet("passphrase")} /> : null}
          {biometric.available ? (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Unlock with {biometric.label}</Text>
              <Switch
                value={biometric.enabled}
                onValueChange={(on) => biometric.setEnabled(on).catch(() => setError(`Couldn't change ${biometric.label}.`))}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={`Unlock with ${biometric.label}`}
              />
            </View>
          ) : null}
        </Card>

        <Card>
          <Label>Support</Label>
          <LinkRow label="Report a bug" onPress={reportBug} />
        </Card>

        <Card>
          <Label>Legal</Label>
          <LinkRow label="Privacy policy" onPress={() => Linking.openURL(`${WEB_URL}/privacy`)} />
          <LinkRow label="Terms of use" onPress={() => Linking.openURL(`${WEB_URL}/terms`)} />
        </Card>

        <Button title="Log out" variant="secondary" onPress={logOut} />
        <Button title="Delete account" variant="danger" onPress={remove} />
      </ScrollView>
      {sheet === "mode" ? <SwitchModeSheet onClose={() => setSheet(null)} /> : null}
      {sheet === "passphrase" ? <ChangePassphraseSheet onClose={() => setSheet(null)} /> : null}
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="link">
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.screen },
  content: { padding: space.md, gap: space.md },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md, minHeight: 32 },
  rowLabel: { color: colors.text, fontSize: font.body },
  rowValue: { color: colors.textSecondary, fontSize: font.body, flexShrink: 1 },
  chevron: { color: colors.textSecondary, fontSize: font.heading },
  segmented: { flexDirection: "row", gap: 4 },
  segment: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  segmentOn: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
  segmentText: { color: colors.textSecondary, fontSize: font.label, fontWeight: weight.semiBold },
  segmentTextOn: { color: colors.text },
});

import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, TextLink } from "./ui";
import { useBiometricLock } from "../context/BiometricLockContext";
import { useAuth } from "../context/AuthContext";
import { colors, font, space, weight } from "../theme";

// Covers the whole app until Face ID / Touch ID succeeds.
export function LockScreen() {
  const { label, unlock } = useBiometricLock();
  const { logout } = useAuth();

  useEffect(() => {
    unlock().catch(() => {});
  }, [unlock]);

  return (
    <View style={styles.screen}>
      <Ionicons name="lock-closed" size={40} color={colors.textSecondary} />
      <Text style={styles.title}>Invapp is locked</Text>
      <View style={styles.actions}>
        <Button title={`Unlock with ${label}`} onPress={() => unlock().catch(() => {})} />
        <TextLink title="Log out" onPress={logout} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    position: "absolute", top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: colors.screen,
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    padding: space.lg,
  },
  title: { color: colors.text, fontSize: font.title, fontWeight: weight.bold },
  actions: { alignSelf: "stretch", gap: space.md, marginTop: space.md },
});

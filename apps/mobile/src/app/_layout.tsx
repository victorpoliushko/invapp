import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { AccountProvider, useAccount } from "../context/AccountContext";
import { VaultProvider, useVault } from "../context/VaultContext";
import { BiometricLockProvider, useBiometricLock } from "../context/BiometricLockContext";
import { LockScreen } from "../components/LockScreen";
import { Loading } from "../components/ui";
import { colors } from "../theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AccountProvider>
          <VaultProvider>
            <BiometricLockProvider>
              <StatusBar style="light" />
              <RootStack />
              <BiometricGate />
            </BiometricLockProvider>
          </VaultProvider>
        </AccountProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function BiometricGate() {
  const { locked } = useBiometricLock();
  return locked ? <LockScreen /> : null;
}

function RootStack() {
  const { ready, userId } = useAuth();
  const { verified } = useAccount();
  const { status } = useVault();

  if (!ready) return <Loading />;

  const signedIn = userId != null;
  const unverified = signedIn && verified === false;
  const unlocked = signedIn && verified === true && status === "unlocked";
  const needsVault = signedIn && !unverified && !unlocked;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.screen } }}>
      <Stack.Screen name="auth-redirect" />
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>
      <Stack.Protected guard={unverified}>
        <Stack.Screen name="verify-email" />
      </Stack.Protected>
      <Stack.Protected guard={needsVault}>
        <Stack.Screen name="vault" />
      </Stack.Protected>
      <Stack.Protected guard={unlocked}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="portfolio/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

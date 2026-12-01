import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { getItem, removeItem, setItem } from "../lib/storage";
import { useAuth } from "./AuthContext";

const ENABLED_KEY = "invapp.biometricLock";
// Coming back within this time (e.g. switching apps briefly) doesn't re-lock.
const RELOCK_AFTER_MS = 60 * 1000;

type BiometricLockContextType = {
  // Face ID / Touch ID / fingerprint is set up on this device.
  available: boolean;
  label: string;
  enabled: boolean;
  locked: boolean;
  setEnabled: (on: boolean) => Promise<void>;
  unlock: () => Promise<void>;
};

const BiometricLockContext = createContext<BiometricLockContextType | undefined>(undefined);

async function biometricLabel(): Promise<string> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
    return Platform.OS === "ios" ? "Face ID" : "Face unlock";
  }
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
    return Platform.OS === "ios" ? "Touch ID" : "Fingerprint";
  }
  return "Biometrics";
}

const authenticate = (promptMessage: string) =>
  LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: "Cancel" }).then((r) => r.success);

export function BiometricLockProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const [available, setAvailable] = useState(false);
  const [label, setLabel] = useState("Face ID");
  const [enabled, setEnabledState] = useState(false);
  const [locked, setLocked] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    if (Platform.OS === "web") return;
    (async () => {
      const [hardware, enrolled, stored] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
        getItem(ENABLED_KEY),
      ]);
      const ok = hardware && enrolled;
      setAvailable(ok);
      if (ok) setLabel(await biometricLabel());
      const on = ok && stored === "1";
      setEnabledState(on);
      // Cold start: lock straight away if the user turned it on.
      if (on) setLocked(true);
    })().catch(() => setAvailable(false));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") backgroundedAt.current = Date.now();
      if (state === "active" && backgroundedAt.current != null) {
        if (Date.now() - backgroundedAt.current > RELOCK_AFTER_MS) setLocked(true);
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, [enabled]);

  // Signing out also drops the lock; the setting stays on for this device.
  useEffect(() => {
    if (userId) return;
    setLocked(false);
  }, [userId]);

  const unlock = useCallback(async () => {
    if (await authenticate("Unlock Invapp")) setLocked(false);
  }, []);

  const setEnabled = useCallback(
    async (on: boolean) => {
      if (on) {
        if (!(await authenticate(`Turn on ${label}`))) return;
        await setItem(ENABLED_KEY, "1");
      } else {
        await removeItem(ENABLED_KEY);
      }
      setEnabledState(on);
    },
    [label],
  );

  return (
    <BiometricLockContext.Provider
      value={{ available, label, enabled, locked: locked && userId != null, setEnabled, unlock }}
    >
      {children}
    </BiometricLockContext.Provider>
  );
}

export function useBiometricLock() {
  const context = useContext(BiometricLockContext);
  if (!context) throw new Error("useBiometricLock must be used within BiometricLockProvider");
  return context;
}

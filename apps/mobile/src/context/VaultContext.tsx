import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import {
  activateKey,
  createVault,
  currentDataKey,
  decodeKey,
  encodeKey,
  lockVault,
  newDataKey,
  privateRecord,
  restoreKey,
  StoredVault,
  unlockWithPassphrase,
  unlockWithRecoveryKey,
  wrapForPassphrase,
} from "@invapp/shared";
import { secureFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { useAccount } from "./AccountContext";

export type VaultStatus = "idle" | "loading" | "setup" | "locked" | "unlocked" | "error";

type VaultContextType = {
  status: VaultStatus;
  mode: StoredVault["mode"] | null;
  retry: () => void;
  setUpStandard: () => Promise<void>;
  setUpPrivate: (passphrase: string) => Promise<{ recoveryKey: string; finish: () => Promise<void> }>;
  unlock: (passphrase: string) => Promise<void>;
  recover: (recoveryKey: string) => Promise<void>;
  changePassphrase: (current: string, next: string) => Promise<void>;
  switchToPrivate: (passphrase: string) => Promise<{ recoveryKey: string; finish: () => Promise<void> }>;
  switchToStandard: (passphrase: string) => Promise<void>;
};

const VaultContext = createContext<VaultContextType | undefined>(undefined);

async function readVault(res: Response): Promise<StoredVault | null> {
  if (!res.ok) throw new Error("Failed to load vault");
  const data = await res.json();
  return data?.vault ?? null;
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const { verified } = useAccount();
  const [status, setStatus] = useState<VaultStatus>("idle");
  const [vault, setVault] = useState<StoredVault | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId || !verified) {
      setVault(null);
      setStatus("idle");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        const record = await readVault(await secureFetch("/vault", { skipDecrypt: true }));
        if (cancelled) return;
        setVault(record);
        if (!record) {
          lockVault();
          setStatus("setup");
          return;
        }
        if (record.mode === "STANDARD" && record.managedKey) {
          await activateKey(userId, decodeKey(record.managedKey));
          if (!cancelled) setStatus("unlocked");
          return;
        }
        const restored = await restoreKey(userId);
        if (!cancelled) setStatus(restored ? "unlocked" : "locked");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, verified, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const setUpStandard = useCallback(async () => {
    if (!userId) throw new Error("Not signed in");
    const dataKey = newDataKey();
    const res = await secureFetch("/vault/standard", {
      method: "POST",
      body: JSON.stringify({ key: encodeKey(dataKey) }),
      skipDecrypt: true,
    });
    const saved = await readVault(res);
    await activateKey(userId, dataKey);
    setVault(saved);
    setStatus("unlocked");
  }, [userId]);

  const setUpPrivate = useCallback(
    async (passphrase: string) => {
      if (!userId) throw new Error("Not signed in");
      const { record, recoveryKey, dataKey } = await createVault(passphrase);
      const saved = await readVault(
        await secureFetch("/vault", { method: "POST", body: JSON.stringify(record), skipDecrypt: true }),
      );
      return {
        recoveryKey,
        finish: async () => {
          await activateKey(userId, dataKey);
          setVault(saved);
          setStatus("unlocked");
        },
      };
    },
    [userId],
  );

  const unlock = useCallback(
    async (passphrase: string) => {
      if (!userId || !vault) throw new Error("Not signed in");
      await activateKey(userId, await unlockWithPassphrase(privateRecord(vault), passphrase));
      setStatus("unlocked");
    },
    [userId, vault],
  );

  const recover = useCallback(
    async (recoveryKey: string) => {
      if (!userId || !vault) throw new Error("Not signed in");
      await activateKey(userId, await unlockWithRecoveryKey(privateRecord(vault), recoveryKey));
      setStatus("unlocked");
    },
    [userId, vault],
  );

  const changePassphrase = useCallback(
    async (current: string, next: string) => {
      if (!vault) throw new Error("Encryption is not set up");
      const dataKey = await unlockWithPassphrase(privateRecord(vault), current);
      const wrap = await wrapForPassphrase(dataKey, next);
      setVault(
        await readVault(
          await secureFetch("/vault/passphrase", { method: "PUT", body: JSON.stringify(wrap), skipDecrypt: true }),
        ),
      );
    },
    [vault],
  );

  const switchToPrivate = useCallback(async (passphrase: string) => {
    const { record, recoveryKey } = await createVault(passphrase, currentDataKey());
    const saved = await readVault(
      await secureFetch("/vault/private", { method: "PUT", body: JSON.stringify(record), skipDecrypt: true }),
    );
    return { recoveryKey, finish: async () => setVault(saved) };
  }, []);

  const switchToStandard = useCallback(
    async (passphrase: string) => {
      if (!vault) throw new Error("Encryption is not set up");
      const dataKey = await unlockWithPassphrase(privateRecord(vault), passphrase);
      setVault(
        await readVault(
          await secureFetch("/vault/standard", {
            method: "PUT",
            body: JSON.stringify({ key: encodeKey(dataKey) }),
            skipDecrypt: true,
          }),
        ),
      );
    },
    [vault],
  );

  return (
    <VaultContext.Provider
      value={{
        status,
        mode: vault?.mode ?? null,
        retry,
        setUpStandard,
        setUpPrivate,
        unlock,
        recover,
        changePassphrase,
        switchToPrivate,
        switchToStandard,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault() {
  const context = useContext(VaultContext);
  if (!context) throw new Error("useVault must be used within VaultProvider");
  return context;
}

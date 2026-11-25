import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { API_BASE_URL } from "../lib/config";
import { secureFetch } from "../lib/api";
import { useAuth } from "./AuthContext";

export type Account = {
  id: string;
  username: string;
  email: string;
  defaultCurrency: string;
  emailVerifiedAt: string | null;
};

type AccountContextType = {
  account: Account | null;
  verified: boolean | null;
  refresh: () => Promise<void>;
  resendVerification: () => Promise<void>;
  setDefaultCurrency: (currency: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  convert: (amount: number, from: string, to: string) => number;
  toUsd: (amount: number, from: string) => number;
  fromUsd: (amountUsd: number, to: string) => number;
};

const AccountContext = createContext<AccountContextType | undefined>(undefined);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { userId, logout } = useAuth();
  const [account, setAccount] = useState<Account | null>(null);
  const [rates, setRates] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/fx/rates`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setRates(data.rates))
      .catch(() => setRates(null));
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const res = await secureFetch(`/users/${userId}`, { skipDecrypt: true });
    if (!res.ok) throw new Error("Failed to load account");
    setAccount(await res.json());
  }, [userId]);

  useEffect(() => {
    setAccount(null);
    if (userId) refresh().catch(() => {});
  }, [userId, refresh]);

  const resendVerification = useCallback(async () => {
    const res = await secureFetch("/auth-v2/resend-verification", { method: "POST", skipDecrypt: true });
    if (res.status === 429) throw new Error("Please wait a minute before asking for another email.");
    if (!res.ok) throw new Error("Couldn't send the email. Please try again.");
  }, []);

  const setDefaultCurrency = useCallback(
    async (currency: string) => {
      if (!userId) return;
      const res = await secureFetch(`/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ defaultCurrency: currency }),
        skipDecrypt: true,
      });
      if (!res.ok) throw new Error("Couldn't save the currency");
      setAccount((a) => (a ? { ...a, defaultCurrency: currency } : a));
    },
    [userId],
  );

  const deleteAccount = useCallback(async () => {
    if (!userId) return;
    const res = await secureFetch(`/users/${userId}`, { method: "DELETE", skipDecrypt: true });
    if (!res.ok) throw new Error("Couldn't delete the account");
    await logout();
  }, [userId, logout]);

  const convert = useCallback(
    (amount: number, from: string, to: string) => {
      if (from === to || !rates) return amount;
      const fromRate = rates[from];
      const toRate = rates[to];
      if (!fromRate || !toRate) return amount;
      return (amount / fromRate) * toRate;
    },
    [rates],
  );
  const toUsd = useCallback((amount: number, from: string) => convert(amount, from, "USD"), [convert]);
  const fromUsd = useCallback((amountUsd: number, to: string) => convert(amountUsd, "USD", to), [convert]);

  const verified = account ? account.emailVerifiedAt != null : null;

  return (
    <AccountContext.Provider
      value={{ account, verified, refresh, resendVerification, setDefaultCurrency, deleteAccount, convert, toUsd, fromUsd }}
    >
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (!context) throw new Error("useAccount must be used within AccountProvider");
  return context;
}

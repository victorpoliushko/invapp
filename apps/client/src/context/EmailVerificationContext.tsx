import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "../AuthContext";
import { secureFetch } from "../api/secureFetch";

type EmailVerificationContextType = {
  verified: boolean | null;
  email: string | null;
  refresh: () => Promise<void>;
  resend: () => Promise<void>;
};

const EmailVerificationContext = createContext<EmailVerificationContextType | undefined>(undefined);

export function EmailVerificationProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const [verified, setVerified] = useState<boolean | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const res = await secureFetch(`/users/${userId}`, { skipDecrypt: true });
    if (!res.ok) throw new Error("Failed to load account");
    const user = await res.json();
    setEmail(user.email ?? null);
    setVerified(user.emailVerifiedAt != null);
  }, [userId]);

  useEffect(() => {
    setVerified(null);
    setEmail(null);
    if (userId) refresh().catch(() => setVerified(null));
  }, [userId, refresh]);

  const resend = useCallback(async () => {
    const res = await secureFetch("/auth-v2/resend-verification", { method: "POST" });
    if (res.status === 429) throw new Error("Please wait a minute before asking for another email.");
    if (!res.ok) throw new Error("Couldn't send the email. Please try again.");
  }, []);

  return (
    <EmailVerificationContext.Provider value={{ verified, email, refresh, resend }}>
      {children}
    </EmailVerificationContext.Provider>
  );
}

export function useEmailVerification() {
  const context = useContext(EmailVerificationContext);
  if (!context) throw new Error("useEmailVerification must be used within EmailVerificationProvider");
  return context;
}

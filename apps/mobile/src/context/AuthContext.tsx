import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { lockVault } from "@invapp/shared";
import { onSignedOut, publicPost, secureFetch, session } from "../lib/api";

type AuthContextType = {
  ready: boolean;
  userId: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { username: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    return typeof message === "string" ? message : fallback;
  } catch {
    return fallback;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    session.load().then((id) => {
      setUserId(id);
      setReady(true);
    });
    return onSignedOut(() => {
      lockVault();
      setUserId(null);
    });
  }, []);

  const signIn = useCallback(async (res: Response, fallback: string) => {
    if (!res.ok) throw new Error(await errorMessage(res, fallback));
    const data = await res.json();
    await session.save(data.userId, data.accessToken, data.refreshToken);
    setUserId(data.userId);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await publicPost("/auth-v2/login", { email: email.trim().toLowerCase(), password });
      if (res.status === 403 || res.status === 404 || res.status === 401) throw new Error("Wrong email or password");
      await signIn(res, "Couldn't log in. Please try again.");
    },
    [signIn],
  );

  const register = useCallback(
    async (input: { username: string; email: string; password: string }) => {
      const res = await publicPost("/auth-v2/register", input);
      await signIn(res, "Couldn't create the account. Please try again.");
    },
    [signIn],
  );

  const logout = useCallback(async () => {
    try {
      await secureFetch("/auth-v2/logout", { method: "POST", skipDecrypt: true });
    } catch {
      // ignore network errors on logout
    }
    lockVault();
    await session.clear();
    setUserId(null);
  }, []);

  return <AuthContext.Provider value={{ ready, userId, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

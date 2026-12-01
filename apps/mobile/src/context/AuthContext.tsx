import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { lockVault } from "@invapp/shared";
import { onSignedOut, publicPost, secureFetch, session } from "../lib/api";
import { API_BASE_URL } from "../lib/config";

type AuthContextType = {
  ready: boolean;
  userId: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { username: string; email: string; password: string }) => Promise<void>;
  // Both resolve without signing in when the user cancels.
  loginWithGoogle: () => Promise<void>;
  loginWithApple: () => Promise<void>;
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

  const loginWithGoogle = useCallback(async () => {
    // The API runs the Google OAuth flow and redirects back to this URL with the tokens.
    const redirect = Linking.createURL("auth-redirect");
    const result = await WebBrowser.openAuthSessionAsync(
      `${API_BASE_URL}/auth-v2/google/login?redirect=${encodeURIComponent(redirect)}`,
      redirect,
    );
    if (result.type !== "success") return;
    const params = Linking.parse(result.url).queryParams ?? {};
    const { userId: id, accessToken, refreshToken } = params;
    if (typeof id !== "string" || typeof accessToken !== "string" || typeof refreshToken !== "string") {
      throw new Error("Couldn't sign in with Google. Please try again.");
    }
    await session.save(id, accessToken, refreshToken);
    setUserId(id);
  }, []);

  const loginWithApple = useCallback(async () => {
    let credential: AppleAuthentication.AppleAuthenticationCredential;
    try {
      credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
    } catch (err) {
      if ((err as { code?: string }).code === "ERR_REQUEST_CANCELED") return;
      throw new Error("Couldn't sign in with Apple. Please try again.");
    }
    if (!credential.identityToken) throw new Error("Couldn't sign in with Apple. Please try again.");
    const res = await publicPost("/auth-v2/apple", {
      identityToken: credential.identityToken,
      givenName: credential.fullName?.givenName ?? undefined,
    });
    await signIn(res, "Couldn't sign in with Apple. Please try again.");
  }, [signIn]);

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

  return <AuthContext.Provider value={{ ready, userId, login, register, loginWithGoogle, loginWithApple, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

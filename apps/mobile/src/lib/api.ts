import { createSecureFetch, TokenStore } from "@invapp/shared";
import { API_BASE_URL } from "./config";
import { getItem, removeItem, setItem } from "./storage";
import "./crypto";

export { UnauthorizedError } from "@invapp/shared";

const ACCESS = "invapp.accessToken";
const REFRESH = "invapp.refreshToken";
const USER_ID = "invapp.userId";

const signOutListeners = new Set<() => void>();

export function onSignedOut(listener: () => void): () => void {
  signOutListeners.add(listener);
  return () => signOutListeners.delete(listener);
}

export const session = {
  async load() {
    const [userId, accessToken] = await Promise.all([getItem(USER_ID), getItem(ACCESS)]);
    return userId && accessToken ? userId : null;
  },
  async save(userId: string, accessToken: string, refreshToken: string) {
    await Promise.all([setItem(USER_ID, userId), setItem(ACCESS, accessToken), setItem(REFRESH, refreshToken)]);
  },
  async clear() {
    await Promise.all([removeItem(USER_ID), removeItem(ACCESS), removeItem(REFRESH)]);
  },
  accessToken: () => getItem(ACCESS),
};

const tokens: TokenStore = {
  getAccessToken: () => getItem(ACCESS),
  getRefreshToken: () => getItem(REFRESH),
  async setTokens(accessToken, refreshToken) {
    await setItem(ACCESS, accessToken);
    if (refreshToken) await setItem(REFRESH, refreshToken);
  },
  async clear() {
    await session.clear();
    signOutListeners.forEach((listener) => listener());
  },
};

export const secureFetch = createSecureFetch({ baseUrl: API_BASE_URL, tokens });

export async function publicPost(path: string, body: unknown): Promise<Response> {
  return fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

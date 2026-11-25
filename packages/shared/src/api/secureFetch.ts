import { decryptDeep, encryptDeep } from "../crypto/vault";

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
  }
}

export type TokenStore = {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  setTokens(accessToken: string, refreshToken?: string): Promise<void>;
  clear(): Promise<void>;
};

export type SecureFetchInit = RequestInit & { skipDecrypt?: boolean };

export type SecureFetch = (input: string, init?: SecureFetchInit) => Promise<Response>;

async function encryptBody(body: BodyInit | null | undefined): Promise<BodyInit | null | undefined> {
  if (typeof body !== "string") return body;
  try {
    return JSON.stringify(await encryptDeep(JSON.parse(body)));
  } catch (err) {
    if (err instanceof SyntaxError) return body;
    throw err;
  }
}

async function decryptResponse(response: Response): Promise<Response> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;
  const text = await response.text();
  const init = { status: response.status, statusText: response.statusText, headers: response.headers };
  if (!text) return new Response(null, init);
  const decrypted = await decryptDeep(JSON.parse(text));
  return new Response(JSON.stringify(decrypted), init);
}

export function createSecureFetch({ baseUrl, tokens }: { baseUrl: string; tokens: TokenStore }): SecureFetch {
  let refreshing: Promise<boolean> | null = null;

  const refreshTokens = async (): Promise<boolean> => {
    const refreshToken = await tokens.getRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${baseUrl}/auth-v2/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      await tokens.setTokens(data.accessToken, data.refreshToken);
      return true;
    } catch {
      return false;
    }
  };

  const tryRefresh = () => {
    refreshing ??= refreshTokens().finally(() => {
      refreshing = null;
    });
    return refreshing;
  };

  return async (input, { skipDecrypt, ...init } = {}) => {
    const url = input.startsWith("http") ? input : `${baseUrl}${input}`;
    const body = await encryptBody(init.body);

    const send = async () => {
      const token = await tokens.getAccessToken();
      const headers = new Headers(init.headers);
      if (token) headers.set("Authorization", `Bearer ${token}`);
      if (body != null && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      return fetch(url, { ...init, headers, body });
    };

    let response = await send();
    if (response.status === 401) {
      if (!(await tryRefresh())) {
        await tokens.clear();
        throw new UnauthorizedError();
      }
      response = await send();
    }
    return skipDecrypt ? response : decryptResponse(response);
  };
}

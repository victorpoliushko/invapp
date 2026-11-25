import { createSecureFetch, TokenStore } from "@invapp/shared";
import { API_BASE_URL } from "../config";
import "../crypto/vault";

export { UnauthorizedError } from "@invapp/shared";

const localTokenStore: TokenStore = {
  async getAccessToken() {
    return localStorage.getItem("accessToken");
  },
  async getRefreshToken() {
    return localStorage.getItem("refreshToken");
  },
  async setTokens(accessToken, refreshToken) {
    localStorage.setItem("accessToken", accessToken);
    if (refreshToken) localStorage.setItem("refreshToken", refreshToken);
  },
  async clear() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("userId");
  },
};

export const secureFetch = createSecureFetch({ baseUrl: API_BASE_URL, tokens: localTokenStore });

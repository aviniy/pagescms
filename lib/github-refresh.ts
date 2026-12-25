import { AsyncLocalStorage } from "node:async_hooks";
import { getOAuth2Tokens, refreshAccessTokenRequest } from "better-auth/oauth2";
import { GithubConnectionError } from "./github-auth";

// Better Auth wraps provider errors in FAILED_TO_GET_ACCESS_TOKEN. Keep only
// the rejection flag scoped to this call, never the response or credentials.
const attempt = new AsyncLocalStorage<{ rejected: boolean }>();

export async function withGithubRefresh<T>(getAccessToken: () => Promise<T>): Promise<T> {
  const state = { rejected: false };
  try {
    return await attempt.run(state, getAccessToken);
  } catch {
    throw new GithubConnectionError(state.rejected ? 401 : 503);
  }
}

export function githubRefresh(options: { clientId: string; clientSecret: string }, request = fetch) {
  return async (refreshToken: string) => {
    const { body, headers } = await refreshAccessTokenRequest({ refreshToken, options });
    const response = await request("https://github.com/login/oauth/access_token", {
      method: "POST", body, headers, cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const data = await response.json();
    // GitHub can return an OAuth error object with HTTP 200.
    if (!response.ok || data?.error) {
      const state = attempt.getStore();
      if (state && response.status < 500 && response.status !== 429 &&
          ["bad_refresh_token", "invalid_refresh_token", "invalid_grant"].includes(data?.error)) {
        state.rejected = true;
      }
      throw new Error("GitHub refresh failed");
    }
    const tokens = getOAuth2Tokens(data ?? {});
    const now = Date.now();
    if (typeof tokens.accessToken !== "string" || !tokens.accessToken ||
        typeof tokens.refreshToken !== "string" || !tokens.refreshToken ||
        !tokens.accessTokenExpiresAt || !(tokens.accessTokenExpiresAt.getTime() > now + 5000) ||
        !tokens.refreshTokenExpiresAt || !(tokens.refreshTokenExpiresAt.getTime() > now)) {
      throw new Error("Incomplete GitHub refresh response");
    }
    return tokens;
  };
}

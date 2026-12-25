import { GithubConnectionError } from "./github-auth";

type GithubAccount = {
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: Date | null;
  refreshTokenExpiresAt: Date | null;
};
type TokenResult = { accessToken: string; accessTokenExpiresAt?: Date | string | null };

export function createGithubTokenResolver({ readAccount, refresh }: {
  readAccount: (userId: string) => Promise<GithubAccount | undefined>;
  refresh: (userId: string) => Promise<TokenResult>;
}) {
  const inFlight = new Map<string, Promise<string>>();
  const usable = (account?: TokenResult | GithubAccount) => Boolean(account?.accessToken
    && (account.accessTokenExpiresAt == null || new Date(account.accessTokenExpiresAt).getTime() > Date.now() + 5000));

  return async (userId: string): Promise<string> => {
    const account = await readAccount(userId);
    if (usable(account)) return account!.accessToken!;
    if (!account?.refreshToken || (account.refreshTokenExpiresAt && account.refreshTokenExpiresAt.getTime() <= Date.now())) {
      throw new GithubConnectionError(401);
    }
    const pending = inFlight.get(userId);
    if (pending) return pending;
    const job = (async () => {
      try {
        // Another request/server may already have rotated the single-use token.
        const current = await readAccount(userId);
        if (usable(current)) return current!.accessToken!;
        const tokens = await refresh(userId);
        if (!usable(tokens)) throw new GithubConnectionError(503);
        return tokens.accessToken;
      } catch (error) {
        // A second server can receive a rejection before the winner commits.
        // Recheck the account, without replaying the single-use refresh token.
        const rejected = error instanceof GithubConnectionError && error.status === 401;
        for (const delay of rejected ? [0, 100, 300, 600] : [0]) {
          if (delay) await new Promise(resolve => setTimeout(resolve, delay));
          const current = await readAccount(userId);
          if (usable(current)) return current!.accessToken!;
        }
        throw new GithubConnectionError(rejected ? 401 : 503);
      }
    })();
    inFlight.set(userId, job);
    try { return await job; }
    finally { inFlight.delete(userId); }
  };
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { sessionPolicy } from "./session-policy";
import { githubRefresh, withGithubRefresh } from "./github-refresh";
import { githubRecovery } from "./github-auth";

test("the real auth handler issues a 30-day session and rolls its cookie on access", async () => {
  const now = Date.now();
  const token = "test-session-token";
  // A still-valid session issued before changing the policy also gets extended.
  const originalExpiry = new Date(now + 7 * 86400_000 - 7200_000);
  const store = {
    user: [{ id: "user", name: "test", email: "test@example.com", emailVerified: true, createdAt: new Date(now), updatedAt: new Date(now) }],
    session: [{ id: "session", userId: "user", token, expiresAt: originalExpiry, createdAt: new Date(now - 7200_000), updatedAt: new Date(now - 7200_000) }],
  };
  const auth = betterAuth({
    baseURL: "http://localhost:3000", secret: "test-secret-only-for-in-memory-auth-tests-12345",
    database: memoryAdapter(store), session: sessionPolicy,
  });
  // Use the cookie signer shipped with Better Auth, as on an actual login.
  const { makeSignature } = await import("better-auth/crypto");
  const signed = `${token}.${await makeSignature(token, "test-secret-only-for-in-memory-auth-tests-12345")}`;
  const response = await auth.handler(new Request("http://localhost:3000/api/auth/get-session", {
    headers: { Cookie: `better-auth.session_token=${encodeURIComponent(signed)}` },
  }));
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.user.id, "user");
  assert.ok(new Date(payload.session.expiresAt).getTime() > originalExpiry.getTime() + 3600_000);
  assert.ok(Math.abs(new Date(payload.session.expiresAt).getTime() - now - sessionPolicy.expiresIn * 1000) < 10000);
  const cookieAge = Number(response.headers.get("set-cookie")?.match(/Max-Age=(\d+)/i)?.[1]);
  assert.ok(cookieAge >= sessionPolicy.expiresIn - 5 && cookieAge <= sessionPolicy.expiresIn);
});

function githubFixture(request: typeof fetch) {
  const store = { account: [{
    id: "account", providerId: "github", userId: "user", accountId: "github-id",
    accessToken: "old", refreshToken: "old-refresh", accessTokenExpiresAt: new Date(0),
    refreshTokenExpiresAt: new Date(Date.now() + 86400_000), createdAt: new Date(), updatedAt: new Date(),
  }] };
  const client = { clientId: "test-only", clientSecret: "test-only" };
  const auth = betterAuth({
    baseURL: "http://localhost:3000", secret: "test-secret-only-for-in-memory-auth-tests-12345",
    database: memoryAdapter(store), session: sessionPolicy,
    socialProviders: { github: {
      ...client,
      refreshAccessToken: githubRefresh(client, request),
    } },
  });
  const refresh = () => withGithubRefresh(() =>
    auth.api.getAccessToken({ body: { providerId: "github", userId: "user" } }));
  return { store, refresh };
}

test("Better Auth stores GitHub's rotated pair and both expiries, then reuses the result", async () => {
  let calls = 0;
  const { store, refresh } = githubFixture(async (url, init) => {
    calls++;
    assert.equal(url, "https://github.com/login/oauth/access_token");
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.equal(init?.cache, "no-store");
    assert.ok(init?.body instanceof URLSearchParams);
    assert.equal(init.body.get("grant_type"), "refresh_token");
    assert.equal(init.body.get("refresh_token"), "old-refresh");
    return Response.json({
      access_token: "rotated", refresh_token: "rotated-refresh",
      expires_in: 28800, refresh_token_expires_in: 15897600,
    });
  });
  const result = await refresh();
  assert.equal(result.accessToken, "rotated");
  assert.equal(store.account[0].accessToken, "rotated");
  assert.equal(store.account[0].refreshToken, "rotated-refresh");
  assert.ok(store.account[0].accessTokenExpiresAt.getTime() > Date.now() + 28000_000);
  assert.ok(store.account[0].refreshTokenExpiresAt.getTime() > Date.now() + 15000000_000);
  assert.equal((await refresh()).accessToken, "rotated");
  assert.equal(calls, 1);
});

test("OAuth failures are isolated, sanitized and never overwrite the stored GitHub account", async () => {
  const cases = [
    [200, { error: "bad_refresh_token" }, "signin"],
    [400, { error: "invalid_grant" }, "signin"],
    [200, { error: "incorrect_client_credentials" }, "retry"],
    [200, { access_token: "incomplete" }, "retry"],
    [200, { access_token: "incomplete", refresh_token: "new", expires_in: 1, refresh_token_expires_in: 10000 }, "retry"],
    [429, { error: "slow_down" }, "retry"],
    [503, { error: "invalid_grant" }, "retry"],
  ] as const;
  await Promise.all(cases.map(async ([status, body, action]) => {
    const { store, refresh } = githubFixture(async () =>
      Response.json({ ...body, error_description: "provider-internal-detail" }, { status }));
    await assert.rejects(refresh(), (error: Error) => {
      assert.equal(githubRecovery(error), action);
      assert.doesNotMatch(error.message, /provider-internal-detail|old-refresh|incomplete/);
      return true;
    });
    assert.equal(store.account[0].accessToken, "old");
    assert.equal(store.account[0].refreshToken, "old-refresh");
  }));
});

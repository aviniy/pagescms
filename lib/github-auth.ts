export class GithubConnectionError extends Error {
  constructor(readonly status: 401 | 503) {
    super(status === 401
      ? "GitHub 연결이 만료됐어요. GitHub에 다시 로그인해 주세요."
      : "GitHub 연결을 갱신하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}

export function githubRecovery(error: unknown) {
  if (error instanceof GithubConnectionError) return error.status === 503 ? "retry" : "signin";
  if (!(error instanceof Error)) return null;
  const message = error.message.toLowerCase();
  if (message.includes("github authentication failed") || message.includes("bad credentials")) return "signin";
  return null;
}

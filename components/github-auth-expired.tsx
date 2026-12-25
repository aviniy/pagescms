"use client";

import { useState } from "react";
import { signIn } from "@/lib/auth-client";
import { getAuthCallbackURL } from "@/lib/auth-redirect";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { Loader } from "lucide-react";

const GithubAuthExpired = ({ recovery }: { recovery: "retry" | "signin" }) => {
  const [pending, setPending] = useState<"retry" | "signin" | null>(null);
  const [failed, setFailed] = useState(false);

  const handleSignInAgain = async () => {
    if (pending) return;
    setPending("signin");
    setFailed(false);
    try {
      const callbackURL = getAuthCallbackURL(window.location.pathname + window.location.search);
      const result = await signIn.social({
        provider: "github", callbackURL, errorCallbackURL: callbackURL, disableRedirect: true,
      });
      if (!result.data?.url || result.error) throw new Error();
      window.location.assign(result.data.url);
    } catch {
      setFailed(true);
      setPending(null);
    }
  };

  return (
    <Empty className="absolute inset-0 border-0 rounded-none">
      <EmptyHeader>
        <EmptyTitle>{recovery === "retry" ? "GitHub에 연결하지 못했어요" : "GitHub에 다시 로그인해 주세요"}</EmptyTitle>
        <EmptyDescription>
          {recovery === "retry"
            ? "잠시 후 다시 시도해 주세요. 문제가 계속되면 GitHub에 다시 로그인할 수 있어요."
            : "GitHub 연결이 만료됐어요. 같은 계정으로 로그인하면 이 페이지로 돌아옵니다."}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center">
        {recovery === "retry" && (
          <Button disabled={!!pending} onClick={() => {
            setPending("retry");
            window.location.reload();
          }}>
            다시 시도
          </Button>
        )}
        <Button variant={recovery === "retry" ? "outline" : "default"} onClick={handleSignInAgain} disabled={!!pending}>
          {pending === "signin" && <Loader className="size-4 animate-spin" />}
          GitHub로 다시 로그인
        </Button>
        {failed && <p role="alert" className="w-full text-sm text-destructive">로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.</p>}
      </EmptyContent>
    </Empty>
  );
};

export { GithubAuthExpired };

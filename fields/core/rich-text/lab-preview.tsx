"use client";

import { useEffect, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { previewHtml } from "./preview-markdown";
import { Button } from "@/components/ui/button";

const origin = "https://aviniy.github.io";

export function LabPreview({ body, format }: { body: string; format: "markdown" | "html" }) {
  const { getValues } = useFormContext();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [theme, setTheme] = useState("dark");
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  function open() {
    const { title, description, category, tags, createdAt, updatedAt, bodyFont, bodySize } = getValues();
    const html = previewHtml(body, format);
    setStatus("loading");
    setDraft({ title, description, category, tags, createdAt, updatedAt, bodyFont, bodySize, html });
    dialog.current?.showModal();
  }

  function send() {
    if (draft) frame.current?.contentWindow?.postMessage({ ...draft, theme, type: "lab:article-preview" }, origin);
  }

  useEffect(() => {
    if (!draft) return;
    const receive = (event: MessageEvent) => {
      if (event.origin === origin && event.source === frame.current?.contentWindow && event.data?.type === "lab:preview-rendered") setStatus("ready");
    };
    window.addEventListener("message", receive);
    const timer = window.setTimeout(() => setStatus(current => current === "ready" ? current : "failed"), 12000);
    return () => { window.removeEventListener("message", receive); window.clearTimeout(timer); };
  }, [draft, attempt]);

  return <>
    <Button type="button" size="sm" variant="outline" onClick={open}>사이트 미리보기</Button>
    <dialog ref={dialog} onClose={() => setDraft(null)} aria-label="게시글 사이트 미리보기"
      className="fixed inset-0 m-auto w-[96vw] max-w-[1440px] rounded-lg border bg-background p-0 text-foreground shadow-xl backdrop:bg-black/50">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2">
        <strong className="mr-auto">사이트 미리보기</strong>
        <label>테마 <select className="rounded border bg-background p-1" value={theme} onChange={event => {
          const next = event.target.value;
          setTheme(next);
          frame.current?.contentWindow?.postMessage({ ...draft, theme: next, type: "lab:article-preview" }, origin);
        }}>
          <option value="light">밝게</option><option value="dark">어둡게</option><option value="blueprint">청사진 (테스트)</option>
        </select></label>
        <Button type="button" size="sm" variant="outline" onClick={() => dialog.current?.close()}>닫기</Button>
      </div>
      {draft && <>
        {status === "loading" && <p role="status" className="px-4 py-2">미리보기를 불러오는 중…</p>}
        {status === "failed" && <div role="status" className="px-4 py-2">미리보기를 불러오지 못했습니다. <button type="button" className="underline" onClick={() => { setStatus("loading"); setAttempt(n => n + 1); }}>다시 시도</button></div>}
        <iframe key={attempt} ref={frame} title="작성 중인 게시글" sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer"
          src={origin + "/lab/preview/"} className="block h-[78dvh] w-full border-0" onLoad={send} />
      </>}
    </dialog>
  </>;
}

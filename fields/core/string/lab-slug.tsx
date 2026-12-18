"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { ComponentPropsWithRef } from "react";
import { Input } from "@/components/ui/input";
import { labFilename, normalizeLabSlug, validateLabSlug } from "@/lib/filename";
import { categoryPath, defaultSlug, type Category } from "@/lib/lab-path";

type LabSlugProps = ComponentPropsWithRef<"input"> & {
  filename?: string;
  categories: Category[];
};

export function LabSlugInput({ filename, categories, value, ...input }: LabSlugProps) {
  const { clearErrors } = useFormContext();
  const [title, category] = useWatch({ name: ["title", "category"] });
  const raw = String(value ?? "");
  const valid = validateLabSlug(raw);
  const source = filename || (title?.trim() ? labFilename({ title, category }) : "");
  const automatic = defaultSlug(source, category);
  const slug = normalizeLabSlug(raw) || automatic;
  const path = category && slug ? `/lab/${categoryPath(category, categories)}/${slug}/` : "";

  return (
    <div className="grid min-w-0 gap-1.5">
      <Input
        {...input}
        value={raw}
        onChange={event => {
          if (input["aria-invalid"]) clearErrors("urlSlug");
          input.onChange?.(event);
        }}
        placeholder={automatic || "비워 두면 자동 생성"}
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="off"
        aria-invalid={valid !== true}
      />
      {valid === true ? (
        <>
          {path && <output className="break-all text-sm text-foreground" aria-label="공개 주소">{path}</output>}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {filename
              ? "비워 두면 원래 파일명으로 주소를 정합니다. 파일명은 바뀌지 않습니다."
              : "주소의 마지막 부분만 입력하세요. 비워 두면 제목을 사용하고, 백준은 문제 번호를 사용합니다."}
          </p>
        </>
      ) : !input["aria-invalid"] && <p role="alert" className="text-sm text-destructive">{valid}</p>}
    </div>
  );
}

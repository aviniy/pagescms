import { format } from "date-fns";
import slugify from "slugify";
import type { Field } from "../types/field";

const encoder = new TextEncoder();
const maxSegmentBytes = 255;
const windowsDeviceName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const maxLabSlugBytes = maxSegmentBytes - ".md".length;

function slugifyField(value: unknown): string {
  const text = String(value ?? "").normalize("NFC");
  if (!/[\p{L}\p{N}]/u.test(text)) return "";
  if (!/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(text)) {
    return slugify(text, { lower: true, strict: true });
  }

  // Strict mode strips Hangul. Use the same transliteration with an explicit allowlist.
  return slugify(text.replace(/[\p{P}\p{S}]+/gu, " "), {
    lower: true,
    remove: /[^a-zA-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ\s]/g,
  });
}

export function formatEntryFilename(
  pattern: string,
  primaryField: string | undefined,
  readField: (name: string) => unknown,
  now = new Date(),
): string {
  const template = pattern.replace(/\{year\}/g, format(now, "yyyy"))
    .replace(/\{month\}/g, format(now, "MM"))
    .replace(/\{day\}/g, format(now, "dd"))
    .replace(/\{hour\}/g, format(now, "HH"))
    .replace(/\{minute\}/g, format(now, "mm"))
    .replace(/\{second\}/g, format(now, "ss"))
    .replace(/\{(?:primary|slug)\}/g, primaryField ? `{fields.${primaryField}}` : "untitled");

  const fields = /\{(?:fields\.)?([^}]+)\}/g;
  return template.split("/").map((segment) => {
    if (!segment.includes("{")) return segment;

    // Reserve space for the template's literals, including the date and extension.
    const fixed = segment.replace(fields, "");
    let remaining = maxSegmentBytes - encoder.encode(fixed).length;
    const name = segment.replace(fields, (_, field: string) => {
      const slug = slugifyField(readField(field)) || (field === primaryField ? "untitled" : "");
      let end = 0;
      for (const char of slug) {
        const bytes = encoder.encode(char).length;
        if (bytes > remaining) break;
        remaining -= bytes;
        end += char.length;
      }
      return slug.slice(0, end).replace(/-$/, "");
    });

    if (!name || (name.startsWith(".") && !segment.startsWith("."))) return `untitled${name}`;
    if (windowsDeviceName.test(name)) return `_${name}`;
    return name;
  }).join("/");
}

export function isLabSlugField(field: Field): boolean {
  return field.name === "urlSlug" && field.type === "string" && field.options?.labSlug === true;
}

export function normalizeLabSlug(input: string): string {
  return input.trim().replace(/\.md$/i, "").trimEnd().normalize("NFC").replace(/\s+/g, "-").toLowerCase();
}

export function validateLabSlug(input: string): true | string {
  if (!input?.trim()) return true;
  const slug = normalizeLabSlug(input);
  if (!/^[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]+(?:-[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]+)*$/.test(slug)) {
    return "한글, 영문, 숫자를 사용하고 단어 사이는 하이픈(-) 하나로 연결해 주세요.";
  }
  if (windowsDeviceName.test(slug)) return "Windows 예약어는 파일명으로 사용할 수 없어요.";
  if (encoder.encode(slug).length > maxLabSlugBytes) {
    return `주소는 확장자를 제외하고 UTF-8 기준 ${maxLabSlugBytes}바이트까지 입력할 수 있어요.`;
  }
  return true;
}

type LabFilenameInput = {
  title?: unknown;
  category?: unknown;
  urlSlug?: unknown;
};

export function labFilename({ title, category, urlSlug }: LabFilenameInput): string {
  if (typeof urlSlug === "string" && urlSlug.trim() && validateLabSlug(urlSlug) === true) {
    return `${normalizeLabSlug(urlSlug)}.md`;
  }

  const problemNumber = category === "Baekjoon" && typeof title === "string"
    ? title.normalize("NFC").trim().match(/^(?:(?:백준|boj|baekjoon)\s*)?#?(\d+)(?:\s*번)?(?=$|[\s:.-])/i)?.[1]
    : undefined;
  return formatEntryFilename("{title}.md", "title", () => problemNumber ?? title);
}

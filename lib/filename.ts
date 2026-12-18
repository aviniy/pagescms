import { format } from "date-fns";
import slugify from "slugify";

const encoder = new TextEncoder();
const maxSegmentBytes = 255;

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
    if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) return `_${name}`;
    return name;
  }).join("/");
}

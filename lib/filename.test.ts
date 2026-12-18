import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEntryFilename } from "./filename";

const date = new Date(2026, 0, 2, 3, 4, 5);
const filename = (title: string, pattern = "{primary}.md") =>
  formatEntryFilename(pattern, "title", (field) => field === "title" ? title : undefined, date);

test("Korean titles produce readable NFC filenames for all title placeholders", () => {
  for (const field of ["primary", "slug", "fields.title", "title"]) {
    assert.equal(filename("첫 번째 글".normalize("NFD"), `{${field}}.md`), "첫-번째-글.md");
  }
  assert.notEqual(filename("첫 글"), filename("둘째 글"));
  assert.equal(filename("ㅋㅋㅋ"), "ㅋㅋㅋ.md");
});

test("mixed titles keep letters and digits and collapse punctuation and spaces", () => {
  assert.equal(filename("  [개발]   GitHub\t사용법 : 2편!!! "), "개발-github-사용법-2편.md");
  assert.equal(filename("한글ABC123"), "한글abc123.md");
  assert.equal(filename("../첫\\글/이야기?*<>|\u0000"), "첫-글-이야기.md");
});

test("existing Latin slug transformations and date placeholders still work", () => {
  assert.equal(filename("Café & Node.js"), "cafe-and-nodejs.md");
  assert.equal(filename("Hello, World!"), "hello-world.md");
  const pattern = "{year}/{month}/{day}-{hour}{minute}{second}-{primary}.mdx";
  assert.equal(filename("첫 글", pattern), "2026/01/02-030405-첫-글.mdx");
});

test("nested primary fields and explicit field paths keep the configured template", () => {
  const fields: Record<string, unknown> = { "meta.title": "오늘의 글", category: "기록" };
  const result = formatEntryFilename("{fields.category}/{slug}/index.md", "meta.title", (name) => fields[name]);
  assert.equal(result, "기록/오늘의-글/index.md");
  assert.equal(filename("새 글", ".draft-{title}.md"), ".draft-새-글.md");
});

test("empty and unusable titles keep a basename and avoid device names", () => {
  for (const title of ["", "   ", "...", "!!", "🎉", "<>:?/\\*|"]) {
    assert.equal(filename(title), "untitled.md");
    assert.equal(filename(title, "{year}-{month}-{day}-{primary}.md"), "2026-01-02-untitled.md");
  }
  assert.equal(filename("CON"), "_con.md");
  assert.equal(formatEntryFilename("{slug}.md", undefined, () => undefined), "untitled.md");
});

test("long titles fit the UTF-8 filename limit without splitting Hangul or losing the suffix", () => {
  const result = filename("가".repeat(150), "{year}-{month}-{day}-{title}.ko.md");
  assert.match(result, /^2026-01-02-가+\.ko\.md$/);
  assert.ok(Buffer.byteLength(result) <= 255);
  assert.ok(Buffer.byteLength(result) > 252);
});

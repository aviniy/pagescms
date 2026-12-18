import assert from "node:assert/strict";
import { test } from "node:test";
import { conflictingLabSlug, labSlugs } from "./lab-path";
import { formatEntryFilename, isLabSlugField, labFilename, normalizeLabSlug, validateLabSlug } from "./filename";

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

test("Lab slug generation requires the specific string field and an explicit opt-in", () => {
  const field = { name: "urlSlug", type: "string", options: { labSlug: true } };
  assert.equal(isLabSlugField(field), true);
  assert.equal(isLabSlugField({ ...field, name: "slug" }), false);
  assert.equal(isLabSlugField({ ...field, type: "text" }), false);
  assert.equal(isLabSlugField({ ...field, options: { labSlug: "true" } }), false);
  assert.equal(isLabSlugField({ ...field, options: undefined }), false);
});

test("Lab posts use the title when no custom slug was entered", () => {
  assert.equal(labFilename({ title: "오늘의 일기" }), "오늘의-일기.md");
  for (const urlSlug of [null, undefined, "", "  \t "]) {
    assert.equal(labFilename({ title: "첫 글", urlSlug }), "첫-글.md");
  }
  assert.equal(validateLabSlug("   "), true);
  assert.equal(labFilename({}), "untitled.md");
});

test("only Baekjoon posts use a leading problem number automatically", () => {
  const category = "Baekjoon";
  for (const title of ["백준 1000번", "백준1000", "1000", "백준 1000번 A+B", "BOJ 1000", "boj #1000: A+B", "1000번 - A+B"]) {
    assert.equal(labFilename({ title, category }), "1000.md");
  }
  assert.equal(labFilename({ title: "백준 1000번", category: "Algorithm" }), "백준-1000번.md");
  for (const title of ["백준을 시작하며", "풀이 1000개", "2026년 회고"]) {
    assert.equal(labFilename({ title, category }), filename(title));
  }
});

test("a custom Lab slug takes priority and the filename exactly matches its normalized value", () => {
  const urlSlug = "  한글   My\tPost-123.MD  ".normalize("NFD");
  assert.equal(normalizeLabSlug(urlSlug), "한글-my-post-123");
  assert.equal(validateLabSlug(urlSlug), true);
  assert.equal(labFilename({ title: "백준 1000번", category: "Baekjoon", urlSlug }), "한글-my-post-123.md");
  assert.equal(labFilename({ urlSlug: "ㄱㅏ-ㅎㅣ" }), "ㄱㅏ-ㅎㅣ.md");
  assert.equal(labFilename({ urlSlug: "My-Note" }), "my-note.md");
});

test("invalid manual slugs report validation errors and cannot become unsafe preview paths", () => {
  for (const urlSlug of [
    ".md", "x.md.md", "x.mdx", "a.b", "..", "../경로", "a/b", "a\\b", "a%2Fb", "a#b", "a?b",
    "_", "-글", "글-", "첫--글", "가 - 나", "🙂", "a\u0000b", "CON.md", "PRN", "aux", "Nul", "COM1", "lpt9",
  ]) {
    assert.match(String(validateLabSlug(urlSlug)), /[가-힣]/, urlSlug);
    assert.equal(labFilename({ title: "내 글", urlSlug }), "내-글.md");
  }
});

test("manual Lab slugs accept up to 252 normalized UTF-8 bytes and never silently truncate", () => {
  for (const slug of ["가".repeat(84), "a".repeat(252)]) {
    const urlSlug = `  ${slug.normalize("NFD")}.md  `;
    assert.equal(validateLabSlug(urlSlug), true);
    assert.equal(labFilename({ urlSlug }), `${slug}.md`);
    assert.match(String(validateLabSlug(`${slug}a`)), /252/);
  }
});

test("Lab publication protects category names, previously used filenames and active custom URLs", () => {
  const category = "Baekjoon";
  const categories = ["Programming", { value: "Algorithm", parent: "Programming" }];
  const others = [
    { filename: "baekjoon-1032.md", post: { category, urlSlug: "command" } },
    { filename: "1002.md", post: { category } },
    { filename: "temp.md", post: { category, draft: true } },
    { filename: "elsewhere.md", post: { category: "Linux" } },
  ];
  const conflict = (urlSlug: string, filename = "new.md") =>
    conflictingLabSlug(filename, { category, urlSlug }, categories, others);
  assert.equal(conflict("1032"), "1032");
  assert.equal(conflict("Command.md"), "command");
  assert.equal(conflict("1002"), "1002");
  assert.equal(conflict("1000", "1032.md"), "1032");
  assert.equal(conflict("command", "baekjoon-1032.md"), undefined);
  assert.equal(conflict("temp"), undefined);
  assert.equal(conflict("elsewhere"), undefined);
  assert.equal(conflictingLabSlug("algorithm.md", { category: "Programming" }, categories, []), "algorithm");
  assert.deepEqual(labSlugs("dreamhack-start.md", { category: "Dreamhack" }), ["start"]);
  assert.deepEqual(labSlugs("level-1-level-2-11e9e8936e.md", { category: "OverTheWire" }), ["bandit/level-1-to-2"]);
});

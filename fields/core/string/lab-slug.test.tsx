import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { FormProvider, useController, useForm, type UseFormReturn } from "react-hook-form";
import { EditComponent, schema } from "./index";

const dom = new JSDOM("<!doctype html><body></body>");
Object.defineProperties(globalThis, {
  window: { value: dom.window, configurable: true },
  document: { value: dom.window.document, configurable: true },
  navigator: { value: dom.window.navigator, configurable: true },
  HTMLElement: { value: dom.window.HTMLElement, configurable: true },
  IS_REACT_ACT_ENVIRONMENT: { value: true, configurable: true },
});

const field = {
  name: "urlSlug", type: "string",
  options: {
    labSlug: true,
    categories: [
      "Programming",
      { value: "Algorithm", parent: "Programming" },
      { value: "Baekjoon", parent: "Algorithm" },
      "Linux",
    ],
  },
};

test("only opted-in slug fields normalize and validate the saved value", () => {
  const slug = schema(field);
  assert.equal(slug.parse("  한글 My Post.MD "), "한글-my-post");
  assert.equal(slug.parse("  "), "");
  assert.equal(slug.parse("1000"), "1000");
  assert.equal(slug.safeParse("../other").success, false);
  assert.equal(schema({ ...field, options: {} }).parse(" My Post.md "), " My Post.md ");
});

test("the URL preview follows the title, category and optional override without changing the draft", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const initial = { title: "백준 1000번", category: "Baekjoon", urlSlug: "" };
  let form: UseFormReturn<typeof initial>;
  function Editor({ filename }: { filename?: string }) {
    form = useForm({ defaultValues: initial });
    const controller = useController({ control: form.control, name: "urlSlug" });
    return <FormProvider {...form}>
      <EditComponent {...controller.field} field={{ ...field, options: { ...field.options, filename } }} />
    </FormProvider>;
  }
  const preview = () => container.querySelector("output")?.textContent;
  const base = "/lab/programming/algorithm/baekjoon/";
  const update = (name: keyof typeof initial, value: string) => act(async () => form.setValue(name, value));

  try {
    await act(async () => root.render(<Editor />));
    assert.equal(container.querySelector("input")?.placeholder, "1000");
    assert.equal(preview(), base + "1000/");
    await update("urlSlug", "Easy Sum.md");
    await update("title", "백준 1001번");
    assert.equal(preview(), base + "easy-sum/");
    assert.equal(form!.getValues("urlSlug"), "Easy Sum.md");
    await update("urlSlug", "../test");
    assert.equal(preview(), undefined);
    assert.ok(container.querySelector('[role="alert"]'));
    await update("urlSlug", "");
    assert.equal(preview(), base + "1001/");
    await update("category", "Linux");
    await update("title", "리눅스 메모");
    assert.equal(preview(), "/lab/linux/리눅스-메모/");
    await update("category", "Baekjoon");
    await act(async () => root.render(<Editor filename="baekjoon-1032.md" />));
    assert.equal(preview(), base + "1032/");
    await update("title", "제목 수정");
    assert.equal(preview(), base + "1032/");
    await update("urlSlug", "custom");
    assert.equal(preview(), base + "custom/");
    await update("urlSlug", " ");
    assert.equal(preview(), base + "1032/");
  } finally {
    await act(async () => root.unmount());
  }
});

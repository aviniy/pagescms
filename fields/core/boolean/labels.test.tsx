import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createRef, useImperativeHandle } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { useController, useForm, type UseFormReturn } from "react-hook-form";
import { EditComponent, ViewComponent, schema } from "./index";

const dom = new JSDOM("<!doctype html><body></body>");
Object.defineProperties(globalThis, {
  window: { value: dom.window, configurable: true },
  document: { value: dom.window.document, configurable: true },
  navigator: { value: dom.window.navigator, configurable: true },
  HTMLElement: { value: dom.window.HTMLElement, configurable: true },
  IS_REACT_ACT_ENVIRONMENT: { value: true, configurable: true },
});

const field = {
  name: "draft", type: "boolean", label: "공개 여부", default: false,
  options: { falseLabel: "공개", trueLabel: "비공개" },
};

test("visibility choices preserve booleans when switching, restoring and submitting a draft", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const formRef = createRef<UseFormReturn<{ draft: boolean }>>();
  function Editor({ readonly = false }) {
    const form = useForm<{ draft: boolean }>({ defaultValues: { draft: true } });
    useImperativeHandle(formRef, () => form, [form]);
    const controller = useController({ control: form.control, name: "draft" });
    return <EditComponent {...controller.field} field={{ ...field, readonly }} id="visibility" />;
  }
  const current = () => container.querySelector("input:checked")?.parentElement?.textContent;
  try {
    await act(async () => root.render(<Editor />));
    const choices = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    assert.equal(choices.length, 2);
    assert.equal(container.querySelector('[role="radiogroup"]')?.getAttribute("aria-label"), "공개 여부");
    assert.equal(current(), "비공개");
    for (const choice of [false, true]) {
      await act(async () => choices[Number(choice)].click());
      assert.equal(current(), choice ? "비공개" : "공개");
      assert.equal(formRef.current!.getValues("draft"), choice);
      assert.equal(schema(field).parse(formRef.current!.getValues("draft")), choice);
      assert.equal(container.querySelector("#visibility"), choices[Number(choice)]);
    }
    await act(async () => formRef.current!.reset({ draft: false }));
    assert.equal(current(), "공개");
    await act(async () => root.render(<Editor readonly />));
    assert.ok([...choices].every(input => input.disabled));
    await act(async () => choices[1].click());
    assert.equal(formRef.current!.getValues("draft"), false);
  } finally {
    await act(async () => root.unmount());
  }
});

test("collection badges use configured labels and ordinary booleans keep the switch", () => {
  const badge = (value?: boolean) =>
    JSDOM.fragment(renderToStaticMarkup(<ViewComponent value={value} field={field} />)).textContent;
  assert.equal(badge(false), "공개");
  assert.equal(badge(true), "비공개");
  assert.equal(badge(), "공개");
  assert.match(renderToStaticMarkup(<ViewComponent value={false} />), />False</);
  assert.match(renderToStaticMarkup(<EditComponent field={{ ...field, options: {} }} value={true} />), /role="switch"/);
});

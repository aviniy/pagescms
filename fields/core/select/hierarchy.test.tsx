import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { act } from "react";
import { createRoot } from "react-dom/client";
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
  name: "category", type: "select", required: true,
  options: {
    hierarchy: ["대분류", "중분류", "소분류"],
    values: [
      "Programming",
      { value: "Python", parent: "Programming" },
      { value: "Algorithm", parent: "Programming" },
      { value: "Baekjoon", parent: "Algorithm" },
      { value: "CodeTree", parent: "Algorithm" },
      "Research",
      { value: "Paper Review", parent: "Research" },
      "Linux",
    ],
  },
};

test("category changes keep only the selected node and discard old descendants", async () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const selects = () => Array.from(container.querySelectorAll("select"));
  const values = () => selects().map(select => select.value);
  const saved: (string | null)[] = [];
  function render(value: string | null, readonly = false) {
    root.render(<EditComponent
      field={{ ...field, readonly }} value={value}
      onChange={(next: string | null) => { saved.push(next); render(next); }}
    />);
  }
  async function choose(index: number, value: string) {
    await act(async () => {
      const select = selects()[index];
      select.value = value;
      select.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
  }

  try {
    await act(async () => render(null));
    assert.deepEqual(values(), [""]);
    await choose(0, "Programming");
    assert.deepEqual(Array.from(selects()[1].options, option => option.value), ["", "Python", "Algorithm"]);
    await choose(1, "Algorithm");
    await choose(2, "CodeTree");
    assert.deepEqual(values(), ["Programming", "Algorithm", "CodeTree"]);
    await choose(2, "");
    assert.deepEqual(values(), ["Programming", "Algorithm", ""]);
    await choose(1, "Python");
    assert.deepEqual(values(), ["Programming", "Python"]);
    await choose(0, "Research");
    assert.deepEqual(values(), ["Research", ""]);
    await choose(0, "Linux");
    assert.deepEqual(values(), ["Linux"]);
    assert.deepEqual(saved, ["Programming", "Algorithm", "CodeTree", "Algorithm", "Python", "Research", "Linux"]);

    await act(async () => render("Baekjoon", true));
    assert.deepEqual(values(), ["Programming", "Algorithm", "Baekjoon"]);
    assert.ok(selects().every(select => select.disabled));
    assert.deepEqual(selects().map(select => select.getAttribute("aria-label")), field.options.hierarchy);
    await act(async () => render("Paper Review"));
    assert.deepEqual(values(), ["Research", "Paper Review"]);
    assert.equal(saved.length, 7, "restoring a draft must not modify its value");
  } finally {
    await act(async () => root.unmount());
  }
});

test("category validation accepts parent and leaf names, not paths or empty required selections", () => {
  const category = schema(field);
  assert.equal(category.parse("Research"), "Research");
  assert.equal(category.parse("Baekjoon"), "Baekjoon");
  assert.equal(category.safeParse("Programming / Algorithm / Baekjoon").success, false);
  assert.equal(category.safeParse(null).success, false);
});

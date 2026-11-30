import { Mark } from "@tiptap/core";

export const inlineSizes = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48];

function hexColor(value: string) {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  const rgb = /^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/.exec(value);
  if (!rgb) return null;
  return "#" + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, "0")).join("");
}

function styleMark(name: string, property: string, normalize: (value: string) => string | null) {
  return Mark.create({
    name,
    inclusive: false,
    addAttributes() { return { value: { default: null } }; },
    parseHTML() {
      return [{ style: property, getAttrs: value => {
        const normalized = normalize(String(value));
        return normalized ? { value: normalized } : false;
      } }];
    },
    renderHTML({ mark }) {
      const value = normalize(String(mark.attrs.value));
      return ["span", value ? { style: property + ": " + value } : {}, 0];
    },
  });
}

export const TextColor = styleMark("textColor", "color", hexColor);
export const TextSize = styleMark("textSize", "font-size", value =>
  /^\d{1,2}px$/.test(value) && inlineSizes.includes(parseInt(value, 10)) ? value : null
);

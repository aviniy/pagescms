import { Marked, type TokenizerAndRendererExtension } from "marked";

function mathExtension(block: boolean): TokenizerAndRendererExtension {
  const name = block ? "labMathBlock" : "labMathInline";
  const pattern = block ? /^\$\$[^\S\n]*\n([\s\S]+?)\n[^\S\n]*\$\$[^\S\n]*(?:\n|$)/ : /^\$\$([^\n]+?)\$\$/;
  return {
    name, level: block ? "block" : "inline",
    start: text => block ? text.search(/^\$\$[^\S\n]*\n/m) : text.indexOf("$$"),
    tokenizer(source) {
      const match = pattern.exec(source);
      if (match) return { type: name, raw: match[0], text: match[1].trim() };
    },
    renderer(token) {
      const text = token.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const tag = block ? "div" : "span";
      return `<${tag} class="${name}">${text}</${tag}>`;
    },
  };
}

const markdown = new Marked({ extensions: [mathExtension(true), mathExtension(false)] });

export function previewHtml(source: string, format: "markdown" | "html") {
  return format === "html" ? source : markdown.parse(source, { async: false });
}

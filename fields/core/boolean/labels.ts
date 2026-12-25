import type { Field } from "@/types/field";

export function booleanLabels(field?: Field) {
  const { falseLabel, trueLabel } = field?.options ?? {};
  if (typeof falseLabel !== "string" || !falseLabel.trim() ||
      typeof trueLabel !== "string" || !trueLabel.trim()) return;
  return { falseLabel, trueLabel };
}

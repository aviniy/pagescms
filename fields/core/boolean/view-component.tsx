"use client";
import { Badge } from "@/components/ui/badge";
import type { Field } from "@/types/field";
import { booleanLabels } from "./labels";

const ViewComponent = ({ value, field }: { value?: boolean | boolean[] | null; field?: Field }) => {
  const labels = booleanLabels(field);
  const firstValue = Array.isArray(value) ? value[0] : value ?? (labels ? field?.default : undefined);
  if (firstValue == null) return null;
  const extraValuesCount = Array.isArray(value) ? value.length - 1 : 0;

  return (
    <span className="flex items-center gap-x-1.5">
      {firstValue
        ? <Badge variant="secondary">{labels?.trueLabel ?? "True"}</Badge>
        : <Badge variant="secondary" className="text-muted-foreground">{labels?.falseLabel ?? "False"}</Badge>
      }
      {extraValuesCount > 0 && (
        <span className="text-muted-foreground text-xs">
          +{extraValuesCount}
        </span>
      )}
    </span>
  );
};

export { ViewComponent };

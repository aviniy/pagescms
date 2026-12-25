"use client";

import { forwardRef } from "react";
import { Switch } from "@/components/ui/switch";
import { booleanLabels } from "./labels";

const EditComponent = forwardRef((props: any, ref: React.Ref<HTMLInputElement>) => {
  const { field, value, onChange, ...restProps } = props;
  const labels = booleanLabels(field);
  if (labels) {
    const selected = value ?? field.default ?? false;
    return (
      <div
        role="radiogroup"
        aria-label={field.label || field.name}
        aria-describedby={restProps["aria-describedby"]}
        aria-invalid={restProps["aria-invalid"]}
        className="flex flex-wrap items-center gap-x-5 gap-y-1"
      >
        {[false, true].map((choice) => (
          <label
            key={String(choice)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium has-disabled:cursor-not-allowed has-disabled:opacity-60"
          >
            <input
              type="radio"
              name={restProps.name ?? field.name}
              id={selected === choice ? restProps.id : undefined}
              ref={selected === choice ? ref : undefined}
              value={String(choice)}
              checked={selected === choice}
              onChange={() => onChange(choice)}
              onBlur={restProps.onBlur}
              disabled={field.readonly || restProps.disabled}
              className="size-4 cursor-inherit accent-primary"
            />
            {choice ? labels.trueLabel : labels.falseLabel}
          </label>
        ))}
      </div>
    );
  }

  return (
    <div>
      <Switch
        {...restProps}
        ref={ref}
        checked={value}
        onCheckedChange={onChange}
        disabled={field?.readonly}
      />
    </div>
  );
});

export { EditComponent };

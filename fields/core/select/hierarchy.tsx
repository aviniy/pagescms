import { ChevronDownIcon } from "lucide-react";
import type { AriaAttributes, FocusEventHandler, Ref } from "react";

export type Option = {
  value: string;
  label: string;
  parent?: string;
};

type HierarchyProps = AriaAttributes & {
  id?: string;
  ref?: Ref<HTMLSelectElement>;
  options: Option[];
  levels: string[];
  value?: string | null;
  onChange: (value: string | null) => void;
  onBlur?: FocusEventHandler<HTMLSelectElement>;
  readOnly: boolean;
  required?: boolean;
};

// Only the deepest selection is stored. Derive its parents on every render
// so loading an entry or restoring a draft also restores the full path.
export function HierarchySelect({
  options, levels, value, onChange, onBlur, readOnly, required, id, ref, ...aria
}: HierarchyProps) {
  const path: string[] = [];
  let current = value;
  while (current && !path.includes(current)) {
    path.unshift(current);
    current = options.find(option => option.value === current)?.parent;
  }

  return (
    <div className="flex min-w-0 flex-wrap gap-3">
      {levels.map((label, index) => {
        const parent = path[index - 1];
        if (index > 0 && !parent) return null;
        const choices = options.filter(option => option.parent === parent);
        if (choices.length === 0) return null;

        const selected = path[index] ?? "";
        return (
          <label key={index} className="flex min-w-0 flex-[1_1_12rem] flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
            <span className="relative">
              <select
                {...aria}
                id={index === 0 ? id : undefined}
                ref={index === 0 ? ref : undefined}
                aria-label={label}
                aria-required={index === 0 && required}
                className="h-9 w-full min-w-0 appearance-none rounded-md border border-input bg-background pr-9 pl-3 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60 aria-invalid:border-destructive"
                disabled={readOnly}
                value={selected}
                onChange={event => onChange(event.currentTarget.value || parent || null)}
                onBlur={onBlur}
              >
                <option value="">{index === 0 ? "선택하세요" : "선택 안 함"}</option>
                {selected && !choices.some(item => item.value === selected) &&
                  <option value={selected} disabled>{selected}</option>}
                {choices.map(item => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
              <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
            </span>
          </label>
        );
      })}
    </div>
  );
}

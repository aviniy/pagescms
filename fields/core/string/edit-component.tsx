"use client";

import { forwardRef } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { isLabSlugField } from "@/lib/filename";
import { LabSlugInput } from "./lab-slug";

const EditComponent = forwardRef((props: any, ref: React.Ref<HTMLInputElement>) => {
  const { field, ...restProps } = props;
  if (isLabSlugField(field)) {
    return <LabSlugInput
      {...restProps}
      ref={ref}
      readOnly={field.readonly}
      filename={field.options.filename}
      categories={field.options.categories ?? []}
    />;
  }
  return <Input {...restProps} ref={ref} className={cn("text-base", field?.readonly && "focus-visible:border-input focus-visible:ring-0")} readOnly={field?.readonly} />;
});

export { EditComponent };

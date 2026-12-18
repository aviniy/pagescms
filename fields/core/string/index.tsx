import { EditComponent } from "./edit-component";
import { z } from "zod";
import { Field } from "@/types/field";
import { isLabSlugField, normalizeLabSlug, validateLabSlug } from "@/lib/filename";

const schema = (field: Field, configObject?: Record<string, any>) => {
  let zodSchema = z.string();
  
  if (field.required) zodSchema = zodSchema.min(1, "This field is required");
  if (field.pattern) {
    if (typeof field.pattern === "string") {
      zodSchema = zodSchema.regex(new RegExp(field.pattern), "Invalid format");
    } else {
      zodSchema = zodSchema.regex(new RegExp(field.pattern.regex), field.pattern.message || "Invalid pattern format");
    }
  }
  if (field.options?.minlength) zodSchema = zodSchema.min(field.options.minlength as number, `Minimum length is ${field.options.minlength} characters`);
  if (field.options?.maxlength) zodSchema = zodSchema.max(field.options.maxlength as number, `Maximum length is ${field.options.maxlength} characters`);
  
  if (isLabSlugField(field)) {
    return zodSchema.superRefine((value, context) => {
      const result = validateLabSlug(value);
      if (result !== true) context.addIssue({ code: "custom", message: result });
    }).transform(normalizeLabSlug);
  }
  return zodSchema;
};

const label = "String";

export { label, schema, EditComponent };
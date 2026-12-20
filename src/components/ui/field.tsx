"use client";
import * as stylex from "@stylexjs/stylex";
import { cn } from "@/lib/utils";

import { Field as FieldPrimitive } from "@base-ui/react/field";

const styles = stylex.create({
  field: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.5rem" },
  fieldLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    fontWeight: 500,
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
  },
  fieldDescription: {
    color: "var(--muted-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
  },
  fieldError: {
    color: "var(--destructive-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
  },
});

function Field({ className, ...props }: FieldPrimitive.Root.Props) {
  return <FieldPrimitive.Root className={cn(styles.field, className)} data-slot="field" {...props} />;
}

function FieldLabel({ className, ...props }: FieldPrimitive.Label.Props) {
  return (
    <FieldPrimitive.Label
      className={cn(styles.fieldLabel, className)}
      data-slot="field-label"
      {...props}
    />
  );
}

function FieldDescription({ className, ...props }: FieldPrimitive.Description.Props) {
  return (
    <FieldPrimitive.Description
      className={cn(styles.fieldDescription, className)}
      data-slot="field-description"
      {...props}
    />
  );
}

function FieldError({ className, ...props }: FieldPrimitive.Error.Props) {
  return (
    <FieldPrimitive.Error
      className={cn(styles.fieldError, className)}
      data-slot="field-error"
      {...props}
    />
  );
}

const FieldControl = FieldPrimitive.Control;
const FieldValidity = FieldPrimitive.Validity;

export { Field, FieldLabel, FieldDescription, FieldError, FieldControl, FieldValidity };

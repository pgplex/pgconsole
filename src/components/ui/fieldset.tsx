"use client";
import * as stylex from "@stylexjs/stylex";
import { cn } from "@/lib/utils";

import { Fieldset as FieldsetPrimitive } from "@base-ui/react/fieldset";

const styles = stylex.create({
  fieldset: {
    display: "flex",
    width: "100%",
    maxWidth: "16rem",
    flexDirection: "column",
    gap: "1.5rem",
  },
  semibold: { fontWeight: 600 },
});

function Fieldset({ className, ...props }: FieldsetPrimitive.Root.Props) {
  return (
    <FieldsetPrimitive.Root className={cn(styles.fieldset, className)} data-slot="fieldset" {...props} />
  );
}
function FieldsetLegend({ className, ...props }: FieldsetPrimitive.Legend.Props) {
  return (
    <FieldsetPrimitive.Legend
      className={cn(styles.semibold, className)}
      data-slot="fieldset-legend"
      {...props}
    />
  );
}

export { Fieldset, FieldsetLegend };

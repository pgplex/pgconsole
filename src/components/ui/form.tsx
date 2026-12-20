"use client";
import * as stylex from "@stylexjs/stylex";
import { cn } from "@/lib/utils";

import { Form as FormPrimitive } from "@base-ui/react/form";

const styles = stylex.create({
  form: { display: "flex", width: "100%", flexDirection: "column", gap: "1rem" },
});

function Form({ className, ...props }: FormPrimitive.Props) {
  return <FormPrimitive className={cn(styles.form, className)} data-slot="form" {...props} />;
}

export { Form };

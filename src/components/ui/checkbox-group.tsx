"use client";
import * as stylex from "@stylexjs/stylex";
import { cn } from "@/lib/utils";

import { CheckboxGroup as CheckboxGroupPrimitive } from "@base-ui/react/checkbox-group";

const styles = stylex.create({
  checkboxGroup: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.75rem" },
});

function CheckboxGroup({ className, ...props }: CheckboxGroupPrimitive.Props) {
  return <CheckboxGroupPrimitive className={cn(styles.checkboxGroup, className)} {...props} />;
}

export { CheckboxGroup };

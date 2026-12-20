"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./radio-group.module.css";
import { cn } from "@/lib/utils";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";

const styles = stylex.create({
  radioGroup: { display: "flex", flexDirection: "column", gap: "0.75rem" },
  radio: {
    position: "relative",
    display: "inline-flex",
    width: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "9999px",
    borderWidth: "1px",
    borderColor: "var(--input)",
    backgroundColor: "var(--background)",
    backgroundClip: "padding-box",
    boxShadow: {
      default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--ring)",
    },
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  radioIndicator: {
    inset: "-1px",
    position: "absolute",
    display: "flex",
    width: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "9999px",
  },
});

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive
      className={cn(styles.radioGroup, className)}
      data-slot="radio-group"
      {...props}
    />
  );
}

function Radio({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      className={cn(styles.radio, selectors.radio, className)}
      data-slot="radio"
      {...props}
    >
      <RadioPrimitive.Indicator
        className={cn(styles.radioIndicator, selectors.radioIndicator)}
        data-slot="radio-indicator"
      />
    </RadioPrimitive.Root>
  );
}

export { RadioGroup, Radio, Radio as RadioGroupItem };

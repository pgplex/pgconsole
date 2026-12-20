"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./switch.module.css";
import { cn } from "@/lib/utils";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

const styles = stylex.create({
  switch: {
    boxShadow: {
      default: "inset 0 1px color-mix(in oklab, var(--color-black) 4%, transparent)",
      ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--ring)",
    },
    display: "inline-flex",
    height: { default: "1.375rem", "@media (width >= 40rem)": "1.125rem" },
    width: { default: "2.375rem", "@media (width >= 40rem)": "1.875rem" },
    flexShrink: 0,
    alignItems: "center",
    borderRadius: "9999px",
    padding: "1px",
    outlineStyle: "none",
    transitionProperty: "all",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  switchThumb: {
    pointerEvents: "none",
    display: "block",
    width: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
    borderRadius: "9999px",
    backgroundColor: "var(--background)",
    boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
    transitionProperty: "translate,width",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
});

function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      className={cn(styles.switch, selectors.switch, className)}
      data-slot="switch"
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(styles.switchThumb, selectors.switchThumb)}
        data-slot="switch-thumb"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };

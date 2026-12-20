"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./checkbox.module.css";
import { cn } from "@/lib/utils";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";

const styles = stylex.create({
  checkbox: {
    position: "relative",
    display: "inline-flex",
    width: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    borderColor: "var(--input)",
    backgroundColor: "var(--background)",
    backgroundClip: "padding-box",
    boxShadow: {
      default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--focus-color, currentColor)",
    },
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "150ms",
    "--focus-color": "var(--ring)",
  },
  checkboxIndicator: {
    inset: "-1px",
    position: "absolute",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius)",
    color: "var(--primary-foreground)",
  },
  svg: {
    width: { default: "0.875rem", "@media (width >= 40rem)": "0.75rem" },
    height: { default: "0.875rem", "@media (width >= 40rem)": "0.75rem" },
  },
});

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      className={cn(styles.checkbox, selectors.checkbox, className)}
      data-slot="checkbox"
      {...props}
    >
      <CheckboxPrimitive.Indicator
        className={cn(styles.checkboxIndicator, selectors.checkboxIndicator)}
        data-slot="checkbox-indicator"
        render={(props, state) => (
          <span {...props}>
            {state.indeterminate ? (
              <svg
                {...stylex.props(styles.svg)}
                fill="none"
                height="24"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
                viewBox="0 0 24 24"
                width="24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M5.252 12h13.496" />
              </svg>
            ) : (
              <svg
                {...stylex.props(styles.svg)}
                fill="none"
                height="24"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
                viewBox="0 0 24 24"
                width="24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M5.252 12.7 10.2 18.63 18.748 5.37" />
              </svg>
            )}
          </span>
        )}
      />
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };

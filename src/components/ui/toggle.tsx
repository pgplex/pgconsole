"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./toggle.module.css";
import { cn } from "@/lib/utils";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { styleVariants, type VariantProps } from "@/lib/variants";

const styles = stylex.create({
  base: {
    position: "relative",
    display: "inline-flex",
    flexShrink: 0,
    cursor: "pointer",
    userSelect: "none",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
    whiteSpace: "nowrap",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    fontWeight: 500,
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    backgroundColor: {
      default: null,
      "@media (hover: hover)": {
        default: null,
        ":hover": "color-mix(in oklab, var(--accent) 50%, transparent)",
      },
    },
    boxShadow: { default: null, ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--ring)" },
    pointerEvents: { default: null, ":disabled": "none" },
    opacity: { default: null, ":disabled": 0.64 },
  },
  sizeDefault: {
    height: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
    minWidth: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
    paddingInline: "calc(0.5rem - 1px)",
  },
  sizeLg: {
    height: { default: "2.5rem", "@media (width >= 40rem)": "2.25rem" },
    minWidth: { default: "2.5rem", "@media (width >= 40rem)": "2.25rem" },
    paddingInline: "calc(0.625rem - 1px)",
  },
  sizeSm: {
    height: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    minWidth: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    paddingInline: "calc(0.375rem - 1px)",
  },
  variantDefault: { borderColor: "transparent" },
  variantOutline: {
    borderColor: "var(--border)",
    backgroundClip: "padding-box",
    boxShadow: {
      default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--ring)",
    },
  },
});

const toggleVariants = styleVariants([styles.base, selectors.base], {
  defaultVariants: {
    size: "default",
    variant: "default",
  },
  variants: {
    size: {
      default: styles.sizeDefault,
      lg: styles.sizeLg,
      sm: styles.sizeSm,
    },
    variant: {
      default: styles.variantDefault,
      outline: [styles.variantOutline, selectors.variantOutline],
    },
  },
});

function Toggle({
  className,
  variant,
  size,
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      className={cn(toggleVariants({ size, variant }), className)}
      data-slot="toggle"
      {...props}
    />
  );
}

export { Toggle, toggleVariants };

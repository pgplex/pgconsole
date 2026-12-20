import * as stylex from "@stylexjs/stylex";
import selectors from "./button.module.css";
import { cn, type StyleProps } from "@/lib/utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { styleVariants, type VariantProps } from "@/lib/variants";
import type * as React from "react";

const styles = stylex.create({
  base: {
    position: "relative",
    display: "inline-flex",
    flexShrink: 0,
    cursor: "pointer",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
    whiteSpace: "nowrap",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    fontWeight: 550,
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
    transitionProperty: "transform",
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "150ms",
    boxShadow: { default: null, ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--ring)" },
    pointerEvents: { default: null, ":disabled": "none" },
    opacity: { default: null, ":disabled": 0.4 },
  },
  sizeDefault: {
    height: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
    paddingInline: "0.75rem",
  },
  sizeIcon: {
    width: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
    height: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
  },
  sizeIconLg: {
    width: { default: "2.5rem", "@media (width >= 40rem)": "2.25rem" },
    height: { default: "2.5rem", "@media (width >= 40rem)": "2.25rem" },
  },
  sizeIconSm: {
    width: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    height: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
  },
  sizeIconXl: {
    width: { default: "2.75rem", "@media (width >= 40rem)": "2.5rem" },
    height: { default: "2.75rem", "@media (width >= 40rem)": "2.5rem" },
  },
  sizeIconXs: {
    width: { default: "1.75rem", "@media (width >= 40rem)": "1.5rem" },
    height: { default: "1.75rem", "@media (width >= 40rem)": "1.5rem" },
    borderRadius: "var(--radius-sm)",
  },
  sizeLg: {
    height: { default: "2.5rem", "@media (width >= 40rem)": "2.25rem" },
    paddingInline: "0.875rem",
  },
  sizeSm: {
    height: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    gap: "0.375rem",
    paddingInline: "0.625rem",
  },
  sizeXl: {
    height: { default: "2.75rem", "@media (width >= 40rem)": "2.5rem" },
    paddingInline: "1rem",
    fontSize: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    lineHeight: { default: "var(--line-height-lg)", "@media (width >= 40rem)": 1.5 },
  },
  sizeXs: {
    height: { default: "1.75rem", "@media (width >= 40rem)": "1.5rem" },
    gap: "0.25rem",
    borderRadius: "var(--radius-sm)",
    paddingInline: "0.5rem",
    fontSize: { default: "0.875rem", "@media (width >= 40rem)": "0.75rem" },
    lineHeight: { default: "var(--line-height-sm)", "@media (width >= 40rem)": "var(--line-height-xs)" },
  },
  variantDefault: {
    borderColor: "color-mix(in oklab, var(--color-gray-900) 20%, transparent)",
    backgroundColor: {
      default: "var(--action)",
      "@media (hover: hover)": {
        default: null,
        ":hover": "var(--action-hover)",
      },
    },
    color: "var(--color-gray-900)",
  },
  variantDestructive: {
    borderColor: "var(--destructive)",
    backgroundColor: {
      default: "var(--destructive)",
      "@media (hover: hover)": {
        default: null,
        ":hover": "color-mix(in oklab, var(--destructive) 90%, transparent)",
      },
    },
    color: "var(--color-white)",
  },
  variantDestructiveOutline: {
    borderColor: "var(--border)",
    backgroundColor: "transparent",
    color: "var(--destructive-foreground)",
  },
  variantGhost: {
    borderColor: "transparent",
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--accent)" },
    },
  },
  variantLink: {
    borderColor: "transparent",
    textUnderlineOffset: "4px",
    textDecorationLine: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "underline" },
    },
  },
  variantOutline: {
    borderColor: "var(--input)",
    backgroundColor: "var(--background)",
    boxShadow: { default: "0 1px 2px rgb(2 6 23 / 5%)", ":focus-visible": "0 0 0 2px var(--ring)" },
  },
  variantSecondary: {
    borderColor: "var(--border)",
    backgroundColor: {
      default: "var(--secondary)",
      "@media (hover: hover)": {
        default: null,
        ":hover": "color-mix(in oklab, var(--secondary) 95%, var(--foreground))",
      },
    },
    color: "var(--secondary-foreground)",
  },
});

const buttonVariants = styleVariants([styles.base, selectors.base], {
  defaultVariants: {
    size: "default",
    variant: "default",
  },
  variants: {
    size: {
      default: styles.sizeDefault,
      icon: styles.sizeIcon,
      "icon-lg": styles.sizeIconLg,
      "icon-sm": styles.sizeIconSm,
      "icon-xl": [styles.sizeIconXl, selectors.sizeIconXl],
      "icon-xs": [styles.sizeIconXs, selectors.sizeIconXs],
      lg: styles.sizeLg,
      sm: styles.sizeSm,
      xl: [styles.sizeXl, selectors.sizeXl],
      xs: [styles.sizeXs, selectors.sizeXs],
    },
    variant: {
      default: [styles.variantDefault, selectors.variantDefault],
      destructive: [styles.variantDestructive, selectors.variantDestructive],
      "destructive-outline": [styles.variantDestructiveOutline, selectors.variantDestructiveOutline],
      ghost: [styles.variantGhost, selectors.variantGhost],
      link: styles.variantLink,
      outline: [styles.variantOutline, selectors.variantOutline],
      secondary: [styles.variantSecondary, selectors.variantSecondary],
    },
  },
});

interface ButtonProps extends useRender.ComponentProps<"button"> {
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
}

function Button({ xstyle, className, variant, size, render, ...props }: ButtonProps & StyleProps) {
  const typeValue: React.ButtonHTMLAttributes<HTMLButtonElement>["type"] = render ? undefined : "button";

  const defaultProps = {
    className: cn(buttonVariants({ size, variant }), xstyle, className),
    "data-slot": "button",
    type: typeValue,
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(defaultProps, props),
    render,
  });
}

export { Button, buttonVariants };

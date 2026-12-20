import * as stylex from "@stylexjs/stylex";
import selectors from "./badge.module.css";
import { cn, type StyleProps } from "@/lib/utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { styleVariants, type VariantProps } from "@/lib/variants";

const styles = stylex.create({
  base: {
    position: "relative",
    display: "inline-flex",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: "0.25rem",
    whiteSpace: "nowrap",
    borderRadius: "0",
    borderWidth: "1px",
    borderColor: "transparent",
    fontWeight: 500,
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    boxShadow: { default: null, ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--ring)" },
    pointerEvents: { default: null, ":disabled": "none" },
    opacity: { default: null, ":disabled": 0.64 },
  },
  sizeDefault: {
    height: { default: "1.375rem", "@media (width >= 40rem)": "1.125rem" },
    minWidth: { default: "1.375rem", "@media (width >= 40rem)": "1.125rem" },
    paddingInline: "calc(0.25rem - 1px)",
    fontSize: { default: "0.875rem", "@media (width >= 40rem)": "0.75rem" },
    lineHeight: { default: "var(--line-height-sm)", "@media (width >= 40rem)": "var(--line-height-xs)" },
  },
  sizeLg: {
    height: { default: "1.625rem", "@media (width >= 40rem)": "1.375rem" },
    minWidth: { default: "1.625rem", "@media (width >= 40rem)": "1.375rem" },
    paddingInline: "calc(0.375rem - 1px)",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
  },
  sizeSm: {
    height: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
    minWidth: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
    borderRadius: "0",
    paddingInline: "calc(0.25rem - 1px)",
    fontSize: { default: "0.75rem", "@media (width >= 40rem)": ".625rem" },
    lineHeight: "var(--line-height-xs)",
  },
  variantDefault: { backgroundColor: "var(--primary)", color: "var(--primary-foreground)" },
  variantDestructive: { backgroundColor: "var(--destructive)", color: "var(--color-white)" },
  variantError: {
    backgroundColor: "color-mix(in oklab, var(--destructive) 8%, transparent)",
    color: "var(--destructive-foreground)",
  },
  variantInfo: {
    backgroundColor: "color-mix(in oklab, var(--info) 8%, transparent)",
    color: "var(--info-foreground)",
  },
  variantMuted: { backgroundColor: "var(--color-gray-100)", color: "var(--color-gray-600)" },
  variantOutline: { borderColor: "var(--border)", backgroundColor: "transparent" },
  variantSecondary: { backgroundColor: "var(--secondary)", color: "var(--secondary-foreground)" },
  variantSuccess: {
    backgroundColor: "color-mix(in oklab, var(--success) 8%, transparent)",
    color: "var(--success-foreground)",
  },
  variantWarning: {
    backgroundColor: "color-mix(in oklab, var(--warning) 8%, transparent)",
    color: "var(--warning-foreground)",
  },
});

const badgeVariants = styleVariants([styles.base, selectors.base], {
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
      default: [styles.variantDefault, selectors.variantDefault],
      destructive: [styles.variantDestructive, selectors.variantDestructive],
      error: [styles.variantError, selectors.variantError],
      info: [styles.variantInfo, selectors.variantInfo],
      muted: [styles.variantMuted, selectors.variantMuted],
      outline: [styles.variantOutline, selectors.variantOutline],
      secondary: [styles.variantSecondary, selectors.variantSecondary],
      success: [styles.variantSuccess, selectors.variantSuccess],
      warning: [styles.variantWarning, selectors.variantWarning],
    },
  },
});

interface BadgeProps extends useRender.ComponentProps<"span"> {
  variant?: VariantProps<typeof badgeVariants>["variant"];
  size?: VariantProps<typeof badgeVariants>["size"];
}

function Badge({ xstyle, className, variant, size, render, ...props }: BadgeProps & StyleProps) {
  const defaultProps = {
    className: cn(badgeVariants({ size, variant }), xstyle, className),
    "data-slot": "badge",
  };

  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(defaultProps, props),
    render,
  });
}

export { Badge, badgeVariants };

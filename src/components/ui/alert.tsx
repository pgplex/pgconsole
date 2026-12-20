import * as stylex from "@stylexjs/stylex";
import selectors from "./alert.module.css";
import { cn, type StyleProps } from "@/lib/utils";
import { styleVariants, type VariantProps } from "@/lib/variants";
import type * as React from "react";

const styles = stylex.create({
  base: {
    position: "relative",
    display: "grid",
    width: "100%",
    alignItems: "flex-start",
    columnGap: "0.5rem",
    rowGap: "0.125rem",
    borderRadius: "0",
    borderWidth: "1px",
    paddingInline: "0.875rem",
    paddingBlock: "0.75rem",
    color: "var(--card-foreground)",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
  },
  variantDefault: { backgroundColor: "transparent" },
  variantError: {
    borderColor: "color-mix(in oklab, var(--destructive) 32%, transparent)",
    backgroundColor: "color-mix(in oklab, var(--destructive) 4%, transparent)",
  },
  variantInfo: {
    borderColor: "color-mix(in oklab, var(--info) 32%, transparent)",
    backgroundColor: "color-mix(in oklab, var(--info) 4%, transparent)",
  },
  variantSuccess: {
    borderColor: "color-mix(in oklab, var(--success) 32%, transparent)",
    backgroundColor: "color-mix(in oklab, var(--success) 4%, transparent)",
  },
  variantWarning: {
    borderColor: "color-mix(in oklab, var(--warning) 32%, transparent)",
    backgroundColor: "color-mix(in oklab, var(--warning) 4%, transparent)",
  },
  alertTitle: { fontWeight: 500 },
  alertDescription: {
    display: "flex",
    flexDirection: "column",
    gap: "0.625rem",
    color: "var(--muted-foreground)",
  },
  alertAction: {
    display: "flex",
    gap: "0.25rem",
    gridColumnStart: { default: null, "@media (width < 40rem)": 2 },
    marginTop: { default: null, "@media (width < 40rem)": "0.5rem" },
    gridRowStart: { default: null, "@media (width >= 40rem)": 1 },
    gridRowEnd: { default: null, "@media (width >= 40rem)": "3" },
    alignSelf: { default: null, "@media (width >= 40rem)": "center" },
  },
});

const alertVariants = styleVariants([styles.base, selectors.base], {
  defaultVariants: {
    variant: "default",
  },
  variants: {
    variant: {
      default: [styles.variantDefault, selectors.variantDefault],
      error: [styles.variantError, selectors.variantError],
      info: [styles.variantInfo, selectors.variantInfo],
      success: [styles.variantSuccess, selectors.variantSuccess],
      warning: [styles.variantWarning, selectors.variantWarning],
    },
  },
});

function Alert({
  xstyle,
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants> & StyleProps) {
  return (
    <div
      className={cn(alertVariants({ variant }), xstyle, className)}
      data-slot="alert"
      role="alert"
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.alertTitle, selectors.alertTitle, className)}
      data-slot="alert-title"
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.alertDescription, selectors.alertDescription, className)}
      data-slot="alert-description"
      {...props}
    />
  );
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.alertAction, selectors.alertAction, className)}
      data-slot="alert-action"
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, AlertAction };

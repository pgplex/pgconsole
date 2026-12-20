"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./textarea.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import { mergeProps } from "@base-ui/react/merge-props";
import type * as React from "react";

const styles = stylex.create({
  control: {
    position: "relative",
    display: "inline-flex",
    width: "100%",
    borderRadius: "0",
    borderWidth: "1px",
    borderColor: "var(--input)",
    backgroundColor: "var(--background)",
    backgroundClip: "padding-box",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    "--focus-color": "color-mix(in oklab, var(--ring) 24%, transparent)",
  },
  textarea: {
    fieldSizing: "content",
    minHeight: { default: "4.375rem", "@media (width < 40rem)": "5.125rem" },
    width: "100%",
    borderRadius: "inherit",
    paddingInline: "calc(0.75rem - 1px)",
    paddingBlock: "calc(0.375rem - 1px)",
    outlineStyle: "none",
  },
  textareaSizeSm: {
    minHeight: { default: "4.125rem", "@media (width < 40rem)": "4.875rem" },
    paddingInline: "calc(0.625rem - 1px)",
    paddingBlock: "calc(0.25rem - 1px)",
  },
  textareaSizeLg: {
    minHeight: { default: "4.625rem", "@media (width < 40rem)": "5.375rem" },
    paddingBlock: "calc(0.5rem - 1px)",
  },
});

type TextareaProps = React.ComponentProps<"textarea"> & {
  size?: "sm" | "default" | "lg" | number;
  unstyled?: boolean;
};

function Textarea({
  xstyle,
  className,
  size = "default",
  unstyled = false,
  ...props
}: TextareaProps & StyleProps) {
  return (
    <span
      className={cn(!unstyled && [styles.control, selectors.control], xstyle, className)}
      data-size={size}
      data-slot="textarea-control"
    >
      <FieldPrimitive.Control
        render={(defaultProps) => (
          <textarea
            className={cn(
              styles.textarea,
              size === "sm" && styles.textareaSizeSm,
              size === "lg" && styles.textareaSizeLg,
            )}
            data-slot="textarea"
            {...mergeProps(defaultProps, props)}
          />
        )}
      />
    </span>
  );
}

export { Textarea, type TextareaProps };

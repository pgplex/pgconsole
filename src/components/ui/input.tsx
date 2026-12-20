"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./input.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Input as InputPrimitive } from "@base-ui/react/input";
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
  input: {
    height: { default: "2.125rem", "@media (width >= 40rem)": "1.875rem" },
    width: "100%",
    minWidth: "0",
    borderRadius: "inherit",
    paddingInline: "calc(0.75rem - 1px)",
    lineHeight: { default: "2.125rem", "@media (width >= 40rem)": "1.875rem" },
    outlineStyle: "none",
    color: {
      default: null,
      "::placeholder": "color-mix(in oklab, var(--muted-foreground) 72%, transparent)",
    },
  },
  inputSizeSm: {
    height: { default: "1.875rem", "@media (width >= 40rem)": "1.625rem" },
    paddingInline: "calc(0.625rem - 1px)",
    lineHeight: { default: "1.875rem", "@media (width >= 40rem)": "1.625rem" },
  },
  inputSizeLg: {
    height: { default: "2.375rem", "@media (width >= 40rem)": "2.125rem" },
    lineHeight: { default: "2.375rem", "@media (width >= 40rem)": "2.125rem" },
  },
  fileInput: {
    color: { default: "var(--muted-foreground)", "::file-selector-button": "var(--foreground)" },
    marginInlineEnd: { default: null, "::file-selector-button": "0.75rem" },
    backgroundColor: { default: null, "::file-selector-button": "transparent" },
    fontWeight: { default: null, "::file-selector-button": 500 },
    fontSize: { default: null, "::file-selector-button": "0.875rem" },
    lineHeight: { default: null, "::file-selector-button": "var(--line-height-sm)" },
  },
});

type InputProps = Omit<InputPrimitive.Props & React.RefAttributes<HTMLInputElement>, "size"> & {
  size?: "sm" | "default" | "lg" | number;
  unstyled?: boolean;
};

function Input({
  xstyle,
  className,
  size = "default",
  unstyled = false,
  ...props
}: InputProps & StyleProps) {
  return (
    <span
      className={cn(
        !unstyled && [styles.control, selectors.control],
        xstyle,
        typeof className === "string" && className,
      )}
      data-size={size}
      data-slot="input-control"
    >
      <InputPrimitive
        className={cn(
          styles.input,
          size === "sm" && styles.inputSizeSm,
          size === "lg" && styles.inputSizeLg,
          props.type === "search" && selectors.searchInput,
          props.type === "file" && styles.fileInput,
          typeof className === "function" ? className : undefined,
        )}
        data-slot="input"
        size={typeof size === "number" ? size : undefined}
        {...props}
      />
    </span>
  );
}

export { Input, type InputProps };

"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./input-group.module.css";
import { cn } from "@/lib/utils";

import { styleVariants, type VariantProps } from "@/lib/variants";
import type * as React from "react";

import { Input, type InputProps } from "@/components/ui/input";
import { Textarea, type TextareaProps } from "@/components/ui/textarea";

const styles = stylex.create({
  inputGroup: {
    position: "relative",
    display: "inline-flex",
    width: "100%",
    minWidth: "0",
    alignItems: "center",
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
  base: {
    display: "flex",
    height: "auto",
    cursor: "text",
    userSelect: "none",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
  },
  alignBlockEnd: {
    order: 9999,
    width: "100%",
    justifyContent: "flex-start",
    paddingInline: "calc(0.75rem - 1px)",
    paddingBottom: "calc(0.75rem - 1px)",
  },
  alignBlockStart: {
    order: -9999,
    width: "100%",
    justifyContent: "flex-start",
    paddingInline: "calc(0.75rem - 1px)",
    paddingTop: "calc(0.75rem - 1px)",
  },
  alignInlineEnd: { order: 9999, paddingInlineEnd: "calc(0.75rem - 1px)" },
  alignInlineStart: { order: -9999, paddingInlineStart: "calc(0.75rem - 1px)" },
  row: {
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "var(--muted-foreground)",
  },
});

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.inputGroup, selectors.inputGroup, className)}
      data-slot="input-group"
      role="group"
      {...props}
    />
  );
}

const inputGroupAddonVariants = styleVariants([styles.base, selectors.base], {
  defaultVariants: {
    align: "inline-start",
  },
  variants: {
    align: {
      "block-end": [styles.alignBlockEnd, selectors.alignBlockEnd],
      "block-start": [styles.alignBlockStart, selectors.alignBlockStart],
      "inline-end": [styles.alignInlineEnd, selectors.alignInlineEnd],
      "inline-start": [styles.alignInlineStart, selectors.alignInlineStart],
    },
  },
});

function InputGroupAddon({
  className,
  align = "inline-start",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    <div
      className={cn(inputGroupAddonVariants({ align }), className)}
      data-align={align}
      data-slot="input-group-addon"
      onMouseDown={(e) => {
        const target = e.target as HTMLElement;
        const isInteractive = target.closest("button, a");
        if (isInteractive) return;
        e.preventDefault();
        const parent = e.currentTarget.parentElement;
        const input = parent?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
        if (input && !parent?.querySelector("input:focus, textarea:focus")) {
          input.focus();
        }
      }}
      {...props}
    />
  );
}

function InputGroupText({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn(styles.row, selectors.row, className)} {...props} />;
}

function InputGroupInput({ className, ...props }: InputProps) {
  return <Input className={className} unstyled {...props} />;
}

function InputGroupTextarea({ className, ...props }: TextareaProps) {
  return <Textarea className={className} unstyled {...props} />;
}

export { InputGroup, InputGroupAddon, InputGroupText, InputGroupInput, InputGroupTextarea };

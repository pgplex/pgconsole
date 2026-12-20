"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./number-field.module.css";
import { cn } from "@/lib/utils";

import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field";
import { MinusIcon, PlusIcon } from "lucide-react";
import * as React from "react";

import { Label } from "@/components/ui/label";

const styles = stylex.create({
  numberField: {
    display: "flex",
    width: "100%",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "0.5rem",
  },
  numberFieldGroup: {
    position: "relative",
    display: "flex",
    width: "100%",
    justifyContent: "space-between",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    borderColor: { default: "var(--input)", ":focus-within": "var(--ring)" },
    backgroundColor: "var(--background)",
    backgroundClip: "padding-box",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    boxShadow: {
      default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      ":focus-within": "0 0 0 3px var(--focus-color, currentColor)",
    },
    transitionProperty: "box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    "--focus-color": "color-mix(in oklab, var(--ring) 24%, transparent)",
  },
  numberFieldDecrement: {
    position: "relative",
    display: "flex",
    flexShrink: 0,
    cursor: "pointer",
    alignItems: "center",
    justifyContent: "center",
    borderStartStartRadius: "inherit",
    borderEndStartRadius: "inherit",
    paddingInline: "calc(0.75rem - 1px)",
    transitionProperty:
      "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--accent)" },
    },
  },
  numberFieldIncrement: {
    position: "relative",
    display: "flex",
    flexShrink: 0,
    cursor: "pointer",
    alignItems: "center",
    justifyContent: "center",
    borderStartEndRadius: "inherit",
    borderEndEndRadius: "inherit",
    paddingInline: "calc(0.75rem - 1px)",
    transitionProperty:
      "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--accent)" },
    },
  },
  numberFieldInput: {
    height: { default: "2.125rem", "@media (width >= 40rem)": "1.875rem" },
    width: "100%",
    minWidth: "0",
    flexGrow: 1,
    backgroundColor: "transparent",
    paddingInline: "calc(0.75rem - 1px)",
    textAlign: "center",
    fontVariantNumeric: "tabular-nums",
    lineHeight: { default: "2.125rem", "@media (width >= 40rem)": "1.875rem" },
    outlineStyle: "none",
  },
  numberFieldScrubArea: { display: "flex", cursor: "ew-resize" },
  labelLabel: { cursor: "ew-resize" },
  scrubAreaCursor: {
    filter: "drop-shadow(0 1px 1px #0008)",
  },
});

const NumberFieldContext = React.createContext<{
  fieldId: string;
} | null>(null);

function NumberField({
  id,
  className,
  size = "default",
  ...props
}: NumberFieldPrimitive.Root.Props & {
  size?: "sm" | "default" | "lg";
}) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;

  return (
    <NumberFieldContext.Provider value={{ fieldId }}>
      <NumberFieldPrimitive.Root
        className={cn(styles.numberField, className)}
        data-size={size}
        data-slot="number-field"
        id={fieldId}
        {...props}
      />
    </NumberFieldContext.Provider>
  );
}

function NumberFieldGroup({ className, ...props }: NumberFieldPrimitive.Group.Props) {
  return (
    <NumberFieldPrimitive.Group
      className={cn(styles.numberFieldGroup, selectors.numberFieldGroup, className)}
      data-slot="number-field-group"
      {...props}
    />
  );
}

function NumberFieldDecrement({ className, ...props }: NumberFieldPrimitive.Decrement.Props) {
  return (
    <NumberFieldPrimitive.Decrement
      className={cn(styles.numberFieldDecrement, selectors.numberFieldDecrement, className)}
      data-slot="number-field-decrement"
      {...props}
    >
      <MinusIcon />
    </NumberFieldPrimitive.Decrement>
  );
}

function NumberFieldIncrement({ className, ...props }: NumberFieldPrimitive.Increment.Props) {
  return (
    <NumberFieldPrimitive.Increment
      className={cn(styles.numberFieldIncrement, selectors.numberFieldIncrement, className)}
      data-slot="number-field-increment"
      {...props}
    >
      <PlusIcon />
    </NumberFieldPrimitive.Increment>
  );
}

function NumberFieldInput({ className, ...props }: NumberFieldPrimitive.Input.Props) {
  return (
    <NumberFieldPrimitive.Input
      className={cn(styles.numberFieldInput, selectors.numberFieldInput, className)}
      data-slot="number-field-input"
      {...props}
    />
  );
}

function NumberFieldScrubArea({
  className,
  label,
  ...props
}: NumberFieldPrimitive.ScrubArea.Props & {
  label: string;
}) {
  const context = React.useContext(NumberFieldContext);

  if (!context) {
    throw new Error(
      "NumberFieldScrubArea must be used within a NumberField component for accessibility.",
    );
  }

  return (
    <NumberFieldPrimitive.ScrubArea
      className={cn(styles.numberFieldScrubArea, className)}
      data-slot="number-field-scrub-area"
      {...props}
    >
      <Label xstyle={styles.labelLabel} htmlFor={context.fieldId}>
        {label}
      </Label>
      <NumberFieldPrimitive.ScrubAreaCursor {...stylex.props(styles.scrubAreaCursor)}>
        <CursorGrowIcon />
      </NumberFieldPrimitive.ScrubAreaCursor>
    </NumberFieldPrimitive.ScrubArea>
  );
}

function CursorGrowIcon(props: React.ComponentProps<"svg">) {
  return (
    <svg
      fill="black"
      height="14"
      stroke="white"
      viewBox="0 0 24 14"
      width="26"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path d="M19.5 5.5L6.49737 5.51844V2L1 6.9999L6.5 12L6.49737 8.5L19.5 8.5V12L25 6.9999L19.5 2V5.5Z" />
    </svg>
  );
}

export {
  NumberField,
  NumberFieldScrubArea,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldGroup,
  NumberFieldInput,
};

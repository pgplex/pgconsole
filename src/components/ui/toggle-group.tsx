"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./toggle-group.module.css";
import { cn } from "@/lib/utils";

import type { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import type { VariantProps } from "@/lib/variants";
import * as React from "react";

import { Separator } from "@/components/ui/separator";
import { Toggle as ToggleComponent, type toggleVariants } from "@/components/ui/toggle";

const styles = stylex.create({
  toggleGroup: { display: "flex", width: "fit-content" },
  spaced: { gap: "0.125rem" },
  joinedVertical: { flexDirection: "column" },
});

const ToggleGroupContext = React.createContext<VariantProps<typeof toggleVariants>>({
  size: "default",
  variant: "default",
});

function ToggleGroup({
  className,
  variant = "default",
  size = "default",
  orientation = "horizontal",
  children,
  ...props
}: ToggleGroupPrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <ToggleGroupPrimitive
      className={cn(
        styles.toggleGroup,
        selectors.toggleGroup,
        orientation === "horizontal" ? selectors.horizontal : selectors.vertical,
        variant === "default"
          ? styles.spaced
          : orientation === "horizontal"
            ? selectors.joinedHorizontal
            : [styles.joinedVertical, selectors.joinedVertical],
        className,
      )}
      data-size={size}
      data-slot="toggle-group"
      data-variant={variant}
      orientation={orientation}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ size, variant }}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

function Toggle({
  className,
  children,
  variant,
  size,
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext);

  const resolvedVariant = context.variant || variant;
  const resolvedSize = context.size || size;

  return (
    <ToggleComponent
      className={className}
      data-size={resolvedSize}
      data-variant={resolvedVariant}
      size={resolvedSize}
      variant={resolvedVariant}
      {...props}
    >
      {children}
    </ToggleComponent>
  );
}

function ToggleGroupSeparator({
  className,
  orientation = "vertical",
  ...props
}: {
  className?: string;
} & React.ComponentProps<typeof Separator>) {
  return <Separator className={className} orientation={orientation} {...props} />;
}

export { ToggleGroup, Toggle, Toggle as ToggleGroupItem, ToggleGroupSeparator };

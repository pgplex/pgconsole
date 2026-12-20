"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./collapsible.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";

const styles = stylex.create({
  collapsibleTrigger: { cursor: "pointer" },
  collapsiblePanel: {
    height: "var(--collapsible-panel-height)",
    overflow: "hidden",
    transitionProperty: "height",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "200ms",
  },
});

function Collapsible({ xstyle, className, ...props }: CollapsiblePrimitive.Root.Props & StyleProps) {
  return (
    <CollapsiblePrimitive.Root className={cn(xstyle, className)} data-slot="collapsible" {...props} />
  );
}

function CollapsibleTrigger({
  xstyle,
  className,
  ...props
}: CollapsiblePrimitive.Trigger.Props & StyleProps) {
  return (
    <CollapsiblePrimitive.Trigger
      className={cn(styles.collapsibleTrigger, xstyle, className)}
      data-slot="collapsible-trigger"
      {...props}
    />
  );
}

function CollapsiblePanel({ className, ...props }: CollapsiblePrimitive.Panel.Props) {
  return (
    <CollapsiblePrimitive.Panel
      className={cn(styles.collapsiblePanel, selectors.collapsiblePanel, className)}
      data-slot="collapsible-panel"
      {...props}
    />
  );
}

export { Collapsible, CollapsibleTrigger, CollapsiblePanel, CollapsiblePanel as CollapsibleContent };

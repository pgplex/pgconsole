"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./toolbar.module.css";
import { cn } from "@/lib/utils";

import { Toolbar as ToolbarPrimitive } from "@base-ui/react/toolbar";

const styles = stylex.create({
  toolbar: {
    position: "relative",
    display: "flex",
    gap: "0.5rem",
    borderRadius: "0",
    borderWidth: "1px",
    backgroundColor: "var(--card)",
    backgroundClip: "padding-box",
    padding: "0.25rem",
    color: "var(--card-foreground)",
  },
  compactRow: { display: "flex", alignItems: "center", gap: "0.25rem" },
  toolbarSeparator: { flexShrink: 0, backgroundColor: "var(--border)" },
});

function Toolbar({ className, ...props }: ToolbarPrimitive.Root.Props) {
  return (
    <ToolbarPrimitive.Root className={cn(styles.toolbar, className)} data-slot="toolbar" {...props} />
  );
}

function ToolbarButton({ className, ...props }: ToolbarPrimitive.Button.Props) {
  return <ToolbarPrimitive.Button className={cn(className)} data-slot="toolbar-button" {...props} />;
}

function ToolbarLink({ className, ...props }: ToolbarPrimitive.Link.Props) {
  return <ToolbarPrimitive.Link className={cn(className)} data-slot="toolbar-link" {...props} />;
}

function ToolbarInput({ className, ...props }: ToolbarPrimitive.Input.Props) {
  return <ToolbarPrimitive.Input className={cn(className)} data-slot="toolbar-input" {...props} />;
}

function ToolbarGroup({ className, ...props }: ToolbarPrimitive.Group.Props) {
  return (
    <ToolbarPrimitive.Group
      className={cn(styles.compactRow, className)}
      data-slot="toolbar-group"
      {...props}
    />
  );
}

function ToolbarSeparator({ className, ...props }: ToolbarPrimitive.Separator.Props) {
  return (
    <ToolbarPrimitive.Separator
      className={cn(styles.toolbarSeparator, selectors.toolbarSeparator, className)}
      data-slot="toolbar-separator"
      {...props}
    />
  );
}

export { Toolbar, ToolbarGroup, ToolbarSeparator, ToolbarButton, ToolbarLink, ToolbarInput };

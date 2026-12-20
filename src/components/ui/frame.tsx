import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./frame.module.css";
import { cn } from "@/lib/utils";
import type * as React from "react";

const styles = stylex.create({
  frame: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    borderRadius: "0",
    backgroundColor: "color-mix(in oklab, var(--muted) 50%, transparent)",
    padding: "0.25rem",
  },
  framePanel: {
    position: "relative",
    borderRadius: "0",
    borderWidth: "1px",
    backgroundColor: "var(--background)",
    backgroundClip: "padding-box",
    padding: "1.25rem",
    boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
  },
  framePanelHeader: {
    display: "flex",
    flexDirection: "column",
    paddingInline: "1.25rem",
    paddingBlock: "1rem",
  },
  framePanelTitle: { fontWeight: 600, fontSize: "0.875rem", lineHeight: "var(--line-height-sm)" },
  framePanelFooter: {
    display: "flex",
    flexDirection: "column",
    gap: "0.25rem",
    paddingInline: "1.25rem",
    paddingBlock: "1rem",
  },
});

function Frame({
  className,
  stackedPanels = false,
  ...props
}: React.ComponentProps<"div"> & { stackedPanels?: boolean }) {
  return (
    <div
      className={cn(
        styles.frame,
        stackedPanels ? selectors.frameStackedPanels : selectors.frameOtherStackedPanels,
        className,
      )}
      data-slot="frame"
      {...props}
    />
  );
}

function FramePanel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.framePanel, selectors.framePanel, className)}
      data-slot="frame-panel"
      {...props}
    />
  );
}

function FrameHeader({ className, ...props }: React.ComponentProps<"header">) {
  return (
    <header
      className={cn(styles.framePanelHeader, className)}
      data-slot="frame-panel-header"
      {...props}
    />
  );
}

function FrameTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn(styles.framePanelTitle, className)} data-slot="frame-panel-title" {...props} />
  );
}

function FrameDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn(shared.description, className)} data-slot="frame-panel-description" {...props} />
  );
}

function FrameFooter({ className, ...props }: React.ComponentProps<"footer">) {
  return (
    <footer
      className={cn(styles.framePanelFooter, className)}
      data-slot="frame-panel-footer"
      {...props}
    />
  );
}

export { Frame, FramePanel, FrameHeader, FrameTitle, FrameDescription, FrameFooter };

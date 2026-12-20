import * as stylex from "@stylexjs/stylex";
import selectors from "./kbd.module.css";
import { cn } from "@/lib/utils";
import type * as React from "react";

const styles = stylex.create({
  kbd: {
    pointerEvents: "none",
    display: "inline-flex",
    height: "1.25rem",
    minWidth: "1.25rem",
    userSelect: "none",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.25rem",
    borderRadius: "var(--radius-sm)",
    backgroundColor: "var(--muted)",
    paddingInline: "0.25rem",
    fontWeight: 500,
    fontFamily: "var(--font-sans)",
    color: "var(--muted-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
  },
  kbdGroup: { display: "inline-flex", alignItems: "center", gap: "0.25rem" },
});

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return <kbd className={cn(styles.kbd, selectors.kbd, className)} data-slot="kbd" {...props} />;
}

function KbdGroup({ className, ...props }: React.ComponentProps<"kbd">) {
  return <kbd className={cn(styles.kbdGroup, className)} data-slot="kbd-group" {...props} />;
}

export { Kbd, KbdGroup };

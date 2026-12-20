"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./scroll-area.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area";

const styles = stylex.create({
  root: { width: "100%", height: "100%", minHeight: "0" },
  scrollAreaViewport: {
    height: "100%",
    overscrollBehavior: "contain",
    borderRadius: "inherit",
    outlineStyle: "none",
    boxShadow: { default: null, ":focus-visible": "0 0 0 1px var(--background), 0 0 0 3px var(--ring)" },
  },
  scrollAreaViewportScrollFade: {
    "--fade-size": "1.5rem",
    maskImage:
      "linear-gradient(to bottom, black calc(100% - min(var(--fade-size), var(--scroll-area-overflow-y-end))), transparent), linear-gradient(to top, black calc(100% - min(var(--fade-size), var(--scroll-area-overflow-y-start))), transparent), linear-gradient(to right, black calc(100% - min(var(--fade-size), var(--scroll-area-overflow-x-end))), transparent), linear-gradient(to left, black calc(100% - min(var(--fade-size), var(--scroll-area-overflow-x-start))), transparent)",
    maskComposite: "intersect",
  },
  scrollAreaScrollbar: {
    margin: "0.25rem",
    display: "flex",
    opacity: 0,
    transitionProperty: "opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    transitionDelay: "300ms",
  },
  scrollAreaThumb: {
    position: "relative",
    flex: "1 1 0%",
    borderRadius: "9999px",
    backgroundColor: "color-mix(in oklab, var(--foreground) 20%, transparent)",
  },
});

function ScrollArea({
  xstyle,
  className,
  children,
  scrollFade = false,
  scrollbarGutter = false,
  ...props
}: ScrollAreaPrimitive.Root.Props & {
  scrollFade?: boolean;
  scrollbarGutter?: boolean;
} & StyleProps) {
  return (
    <ScrollAreaPrimitive.Root className={cn(styles.root, xstyle, className)} {...props}>
      <ScrollAreaPrimitive.Viewport
        className={cn(
          styles.scrollAreaViewport,
          scrollFade && styles.scrollAreaViewportScrollFade,
          scrollbarGutter && selectors.scrollAreaViewportScrollbarGutter,
        )}
        data-slot="scroll-area-viewport"
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar orientation="vertical" />
      <ScrollBar orientation="horizontal" />
      <ScrollAreaPrimitive.Corner data-slot="scroll-area-corner" />
    </ScrollAreaPrimitive.Root>
  );
}

function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      className={cn(styles.scrollAreaScrollbar, selectors.scrollAreaScrollbar, className)}
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        {...stylex.props(styles.scrollAreaThumb)}
        data-slot="scroll-area-thumb"
      />
    </ScrollAreaPrimitive.Scrollbar>
  );
}

export { ScrollArea, ScrollBar };

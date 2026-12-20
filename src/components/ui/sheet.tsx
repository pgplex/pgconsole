"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./sheet.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

const styles = stylex.create({
  sheetViewport: { position: "fixed", inset: "0", zIndex: 50, display: "grid" },
  sheetViewportSideBottom: { display: "grid", gridTemplateRows: "1fr auto", paddingTop: "3rem" },
  sheetViewportSideTop: { display: "grid", gridTemplateRows: "auto 1fr", paddingBottom: "3rem" },
  sheetViewportSideLeft: { display: "flex", justifyContent: "flex-start" },
  sheetViewportSideRight: { display: "flex", justifyContent: "flex-end" },
  sheetViewportInset: { padding: { default: null, "@media (width >= 40rem)": "1rem" } },
  sheetPopup: {
    position: "relative",
    display: "flex",
    maxHeight: "100%",
    minHeight: "0",
    width: "100%",
    minWidth: "0",
    flexDirection: "column",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    transitionProperty: "opacity,translate",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "200ms",
    willChange: "transform",
  },
  sheetPopupSideBottom: { gridRowStart: 2, borderTopWidth: "1px" },
  sheetPopupSideTop: { borderBottomWidth: "1px" },
  sheetPopupSideLeft: { width: "calc(100% - (3rem))", maxWidth: "28rem", borderInlineEndWidth: "1px" },
  sheetPopupSideRight: {
    gridColumnStart: 2,
    width: "calc(100% - (3rem))",
    maxWidth: "28rem",
    borderInlineStartWidth: "1px",
  },
  sheetPopupInset: {
    borderRadius: { default: null, "@media (width >= 40rem)": "0" },
    borderWidth: { default: null, "@media (width >= 40rem)": "1px" },
  },
  closeButton: { position: "absolute", insetInlineEnd: "0.5rem", top: "0.5rem" },
  sheetHeader: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    padding: "1.5rem",
    paddingBottom: { default: null, "@media (width < 40rem)": "1rem" },
  },
  sheetFooter: {
    display: "flex",
    flexDirection: { default: "column-reverse", "@media (width >= 40rem)": "row" },
    gap: "0.5rem",
    paddingInline: "1.5rem",
    justifyContent: { default: null, "@media (width >= 40rem)": "flex-end" },
  },
  sheetPanel: { paddingInline: "1.5rem", paddingBottom: "1.5rem" },
});

const Sheet = SheetPrimitive.Root;

const SheetPortal = SheetPrimitive.Portal;

function SheetTrigger(props: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose(props: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetBackdrop({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      className={cn(shared.dialogBackdrop, selectors.sheetBackdrop, className)}
      data-slot="sheet-backdrop"
      {...props}
    />
  );
}

function SheetViewport({
  className,
  side,
  inset = false,
  ...props
}: SheetPrimitive.Viewport.Props & {
  side?: "right" | "left" | "top" | "bottom";
  inset?: boolean;
}) {
  return (
    <SheetPrimitive.Viewport
      className={cn(
        styles.sheetViewport,
        side === "bottom" && styles.sheetViewportSideBottom,
        side === "top" && styles.sheetViewportSideTop,
        side === "left" && styles.sheetViewportSideLeft,
        side === "right" && styles.sheetViewportSideRight,
        inset && styles.sheetViewportInset,
        className,
      )}
      data-slot="sheet-viewport"
      {...props}
    />
  );
}

function SheetPopup({
  className,
  children,
  showCloseButton = true,
  side = "right",
  inset = false,
  ...props
}: SheetPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  side?: "right" | "left" | "top" | "bottom";
  inset?: boolean;
}) {
  return (
    <SheetPortal>
      <SheetBackdrop />
      <SheetViewport inset={inset} side={side}>
        <SheetPrimitive.Popup
          className={cn(
            styles.sheetPopup,
            selectors.sheetPopup,
            side === "bottom" && [styles.sheetPopupSideBottom, selectors.sheetPopupSideBottom],
            side === "top" && [styles.sheetPopupSideTop, selectors.sheetPopupSideTop],
            side === "left" && [styles.sheetPopupSideLeft, selectors.sheetPopupSideLeft],
            side === "right" && [styles.sheetPopupSideRight, selectors.sheetPopupSideRight],
            inset && [styles.sheetPopupInset, selectors.sheetPopupInset],
            className,
          )}
          data-slot="sheet-popup"
          {...props}
        >
          {children}
          {showCloseButton && (
            <SheetPrimitive.Close
              aria-label="Close"
              render={<Button xstyle={styles.closeButton} size="icon" variant="ghost" />}
            >
              <XIcon />
            </SheetPrimitive.Close>
          )}
        </SheetPrimitive.Popup>
      </SheetViewport>
    </SheetPortal>
  );
}

function SheetHeader({ xstyle, className, ...props }: React.ComponentProps<"div"> & StyleProps) {
  return (
    <div
      className={cn(styles.sheetHeader, selectors.sheetHeader, xstyle, className)}
      data-slot="sheet-header"
      {...props}
    />
  );
}

function SheetFooter({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "default" | "bare";
}) {
  return (
    <div
      className={cn(
        styles.sheetFooter,
        variant === "default" && shared.dialogFooter,
        variant === "bare" && [shared.bareFooter, selectors.sheetFooterVariantBare],
        className,
      )}
      data-slot="sheet-footer"
      data-border-top={variant === "default" || undefined}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      className={cn(shared.dialogTitle, className)}
      data-slot="sheet-title"
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      className={cn(shared.description, className)}
      data-slot="sheet-description"
      {...props}
    />
  );
}

function SheetPanel({
  className,
  scrollFade = true,
  ...props
}: React.ComponentProps<"div"> & { scrollFade?: boolean }) {
  return (
    <ScrollArea scrollFade={scrollFade}>
      <div
        className={cn(styles.sheetPanel, selectors.sheetPanel, className)}
        data-slot="sheet-panel"
        {...props}
      />
    </ScrollArea>
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetPortal,
  SheetClose,
  SheetBackdrop,
  SheetBackdrop as SheetOverlay,
  SheetPopup,
  SheetPopup as SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
  SheetPanel,
};

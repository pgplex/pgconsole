"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./dialog.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

const styles = stylex.create({
  dialogViewport: {
    position: "fixed",
    inset: "0",
    zIndex: 50,
    display: "grid",
    gridTemplateRows: "1fr auto 1fr",
    justifyItems: "center",
    padding: "1rem",
  },
  mobileViewport: {
    gridTemplateRows: { default: "1fr auto 1fr", "@media (width < 40rem)": "1fr auto" },
    padding: { default: "1rem", "@media (width < 40rem)": "3rem 0 0" },
  },
  dialogPopup: {
    translate: "0 calc(calc(1.25rem * var(--nested-dialogs)) * -1)",
    position: "relative",
    gridRowStart: 2,
    display: "flex",
    maxHeight: "100%",
    minHeight: "0",
    width: "100%",
    minWidth: "0",
    maxWidth: "32rem",
    scale: "calc(1 - 0.1 * var(--nested-dialogs))",
    flexDirection: "column",
    borderRadius: "var(--radius-popup)",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    opacity: "calc(1 - 0.1 * var(--nested-dialogs))",
    boxShadow: "var(--shadow-popup)",
    transitionProperty: "scale,opacity,translate",
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "200ms",
    willChange: "transform",
  },
  mobilePopup: {
    borderRadius: { default: "var(--radius-popup)", "@media (width < 40rem)": "var(--radius-popup) var(--radius-popup) 0 0" },
    borderInlineWidth: { default: null, "@media (width < 40rem)": "0" },
    borderTopWidth: { default: null, "@media (width < 40rem)": "1px" },
    borderBottomWidth: { default: null, "@media (width < 40rem)": "0" },
    opacity: {
      default: "calc(1 - 0.1 * var(--nested-dialogs))",
      "@media (width < 40rem)": "calc(1 - min(var(--nested-dialogs), 1))",
    },
  },
  closeButton: { position: "absolute", insetInlineEnd: "0.5rem", top: "0.5rem" },
  dialogHeader: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    padding: "1.5rem",
    paddingBottom: { default: null, "@media (width < 40rem)": "1rem" },
  },
  dialogFooter: {
    display: "flex",
    flexDirection: { default: "column-reverse", "@media (width >= 40rem)": "row" },
    gap: "0.5rem",
    paddingInline: "1.5rem",
    justifyContent: { default: null, "@media (width >= 40rem)": "flex-end" },
    borderBottomRightRadius: { default: null, "@media (width >= 40rem)": "var(--radius-popup)" },
    borderBottomLeftRadius: { default: null, "@media (width >= 40rem)": "var(--radius-popup)" },
  },
  dialogPanel: { paddingInline: "1.5rem", paddingBottom: "1.5rem" },
});

const Dialog = DialogPrimitive.Root;

const DialogPortal = DialogPrimitive.Portal;

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogBackdrop({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      className={cn(shared.dialogBackdrop, selectors.dialogBackdrop, className)}
      data-slot="dialog-backdrop"
      {...props}
    />
  );
}

function DialogViewport({ xstyle, className, ...props }: DialogPrimitive.Viewport.Props & StyleProps) {
  return (
    <DialogPrimitive.Viewport
      className={cn(styles.dialogViewport, xstyle, className)}
      data-slot="dialog-viewport"
      {...props}
    />
  );
}

function DialogPopup({
  xstyle,
  className,
  children,
  showCloseButton = true,
  portalClassName,
  bottomStickOnMobile = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  portalClassName?: string;
  bottomStickOnMobile?: boolean;
} & StyleProps) {
  return (
    <DialogPortal className={portalClassName}>
      <DialogBackdrop />
      <DialogViewport xstyle={bottomStickOnMobile && styles.mobileViewport}>
        <DialogPrimitive.Popup
          className={cn(
            styles.dialogPopup,
            selectors.dialogPopup,
            bottomStickOnMobile && [styles.mobilePopup, selectors.mobilePopup],
            xstyle,
            className,
          )}
          data-slot="dialog-popup"
          {...props}
        >
          {children}
          {showCloseButton && (
            <DialogPrimitive.Close
              aria-label="Close"
              render={<Button xstyle={styles.closeButton} size="icon" variant="ghost" />}
            >
              <XIcon />
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Popup>
      </DialogViewport>
    </DialogPortal>
  );
}

function DialogHeader({ xstyle, className, ...props }: React.ComponentProps<"div"> & StyleProps) {
  return (
    <div
      className={cn(styles.dialogHeader, selectors.dialogHeader, xstyle, className)}
      data-slot="dialog-header"
      {...props}
    />
  );
}

function DialogFooter({
  xstyle,
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "default" | "bare";
} & StyleProps) {
  return (
    <div
      className={cn(
        styles.dialogFooter,
        variant === "default" && shared.dialogFooter,
        variant === "bare" && [shared.bareFooter, selectors.bareFooter],
        xstyle,
        className,
      )}
      data-slot="dialog-footer"
      data-border-top={variant === "default" || undefined}
      {...props}
    />
  );
}

function DialogTitle({ xstyle, className, ...props }: DialogPrimitive.Title.Props & StyleProps) {
  return (
    <DialogPrimitive.Title
      className={cn(shared.dialogTitle, xstyle, className)}
      data-slot="dialog-title"
      {...props}
    />
  );
}

function DialogDescription({
  xstyle,
  className,
  ...props
}: DialogPrimitive.Description.Props & StyleProps) {
  return (
    <DialogPrimitive.Description
      className={cn(shared.description, xstyle, className)}
      data-slot="dialog-description"
      {...props}
    />
  );
}

function DialogPanel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <ScrollArea>
      <div
        className={cn(styles.dialogPanel, selectors.dialogPanel, className)}
        data-slot="dialog-panel"
        {...props}
      />
    </ScrollArea>
  );
}

export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
  DialogBackdrop,
  DialogBackdrop as DialogOverlay,
  DialogPopup,
  DialogPopup as DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogPanel,
  DialogViewport,
};

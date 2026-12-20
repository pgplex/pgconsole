"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./alert-dialog.module.css";
import { cn } from "@/lib/utils";

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";

const styles = stylex.create({
  alertDialogBackdrop: {
    position: "fixed",
    inset: "0",
    zIndex: 50,
    backgroundColor: "color-mix(in oklab, var(--color-black) 32%, transparent)",
    backdropFilter: "blur(8px)",
    transitionProperty: "all",
    transitionTimingFunction: "cubic-bezier(0, 0, 0.2, 1)",
    transitionDuration: "200ms",
  },
  alertDialogViewport: {
    position: "fixed",
    inset: "0",
    zIndex: 50,
    display: "grid",
    gridTemplateRows: { default: "1fr auto", "@media (width >= 40rem)": "1fr auto 3fr" },
    justifyItems: "center",
    paddingTop: "1.5rem",
    padding: { default: null, "@media (width >= 40rem)": "1rem" },
  },
  alertDialogPopup: {
    translate: {
      default: null,
      "@media (width >= 40rem)": "0 calc(calc(1.25rem * var(--nested-dialogs)) * -1)",
    },
    maxWidth: { default: null, "@media (width >= 40rem)": "32rem" },
    scale: { default: null, "@media (width >= 40rem)": "calc(1 - 0.1 * var(--nested-dialogs))" },
    borderRadius: { default: null, "@media (width >= 40rem)": "0" },
    borderWidth: { default: null, "@media (width >= 40rem)": "1px" },
    position: "relative",
    gridRowStart: 2,
    display: "grid",
    maxHeight: "100%",
    width: "100%",
    minWidth: "0",
    borderTopWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    opacity: {
      default: "calc(1 - 0.1 * var(--nested-dialogs))",
      "@media (width < 40rem)": "calc(1 - min(var(--nested-dialogs), 1))",
    },
    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    transitionProperty: "scale,opacity,translate",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "200ms",
    willChange: "transform",
  },
  alertDialogHeader: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    padding: "1.5rem",
    textAlign: { default: "center", "@media (width >= 40rem)": "left" },
    paddingBottom: { default: null, "@media (width < 40rem)": "1rem" },
  },
  alertDialogFooter: {
    display: "flex",
    flexDirection: { default: "column-reverse", "@media (width >= 40rem)": "row" },
    gap: "0.5rem",
    paddingInline: "1.5rem",
    justifyContent: { default: null, "@media (width >= 40rem)": "flex-end" },
    borderBottomRightRadius: { default: null, "@media (width >= 40rem)": "0" },
    borderBottomLeftRadius: { default: null, "@media (width >= 40rem)": "0" },
  },
});

const AlertDialog = AlertDialogPrimitive.Root;

const AlertDialogPortal = AlertDialogPrimitive.Portal;

function AlertDialogTrigger(props: AlertDialogPrimitive.Trigger.Props) {
  return <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />;
}

function AlertDialogBackdrop({ className, ...props }: AlertDialogPrimitive.Backdrop.Props) {
  return (
    <AlertDialogPrimitive.Backdrop
      className={cn(styles.alertDialogBackdrop, selectors.alertDialogBackdrop, className)}
      data-slot="alert-dialog-backdrop"
      {...props}
    />
  );
}

function AlertDialogViewport({ className, ...props }: AlertDialogPrimitive.Viewport.Props) {
  return (
    <AlertDialogPrimitive.Viewport
      className={cn(styles.alertDialogViewport, className)}
      data-slot="alert-dialog-viewport"
      {...props}
    />
  );
}

function AlertDialogPopup({ className, ...props }: AlertDialogPrimitive.Popup.Props) {
  return (
    <AlertDialogPortal>
      <AlertDialogBackdrop />
      <AlertDialogViewport>
        <AlertDialogPrimitive.Popup
          className={cn(styles.alertDialogPopup, selectors.alertDialogPopup, className)}
          data-slot="alert-dialog-popup"
          {...props}
        />
      </AlertDialogViewport>
    </AlertDialogPortal>
  );
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.alertDialogHeader, selectors.alertDialogHeader, className)}
      data-slot="alert-dialog-header"
      {...props}
    />
  );
}

function AlertDialogFooter({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "default" | "bare";
}) {
  return (
    <div
      className={cn(
        styles.alertDialogFooter,
        variant === "default" && shared.dialogFooter,
        variant === "bare" && shared.bareFooter,
        className,
      )}
      data-slot="alert-dialog-footer"
      {...props}
    />
  );
}

function AlertDialogTitle({ className, ...props }: AlertDialogPrimitive.Title.Props) {
  return (
    <AlertDialogPrimitive.Title
      className={cn(shared.dialogTitle, className)}
      data-slot="alert-dialog-title"
      {...props}
    />
  );
}

function AlertDialogDescription({ className, ...props }: AlertDialogPrimitive.Description.Props) {
  return (
    <AlertDialogPrimitive.Description
      className={cn(shared.description, className)}
      data-slot="alert-dialog-description"
      {...props}
    />
  );
}

function AlertDialogClose(props: AlertDialogPrimitive.Close.Props) {
  return <AlertDialogPrimitive.Close data-slot="alert-dialog-close" {...props} />;
}

export {
  AlertDialog,
  AlertDialogPortal,
  AlertDialogBackdrop,
  AlertDialogBackdrop as AlertDialogOverlay,
  AlertDialogTrigger,
  AlertDialogPopup,
  AlertDialogPopup as AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogClose,
  AlertDialogViewport,
};

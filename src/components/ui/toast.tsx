"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./toast.module.css";
import { cn } from "@/lib/utils";

import { Toast } from "@base-ui/react/toast";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

const styles = stylex.create({
  toastViewport: {
    position: "fixed",
    zIndex: 100,
    marginInline: "auto",
    display: "flex",
    width: "calc(100% - var(--toast-inset) * 2)",
    maxWidth: "22.5rem",
    "--toast-inset": { default: "1rem", "@media (width >= 40rem)": "2rem" },
  },
  root: {
    position: "absolute",
    zIndex: "calc(9999 - var(--toast-index))",
    height: "var(--toast-calc-height)",
    width: "100%",
    userSelect: "none",
    borderRadius: "0",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    transition: "transform .5s cubic-bezier(.22,1,.36,1),opacity .5s,height .15s",

    "--toast-calc-height": "var(--toast-frontmost-height,var(--toast-height))",
    "--toast-gap": "0.75rem",
    "--toast-peek": "0.75rem",
    "--toast-scale": "calc(max(0, 1 - (var(--toast-index) * .1)))",
    "--toast-shrink": "calc(1 - var(--toast-scale))",
  },
  toastClose: {
    position: "absolute",
    top: "0.5rem",
    right: "0.5rem",
    borderRadius: "0",
    padding: "0.125rem",
    color: {
      default: "var(--muted-foreground)",
      "@media (hover: hover)": { default: null, ":hover": "var(--foreground)" },
    },
    transitionProperty:
      "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--muted)" },
    },
  },
  xIcon: { height: "0.875rem", width: "0.875rem" },
  content: {
    pointerEvents: "auto",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.375rem",
    overflow: "hidden",
    paddingLeft: "0.875rem",
    paddingRight: "2rem",
    paddingBlock: "0.75rem",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
    transitionProperty: "opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "250ms",
  },
  message: { display: "flex", gap: "0.5rem" },
  column: { display: "flex", flexDirection: "column", gap: "0.125rem" },
  medium: { fontWeight: 500 },
  muted: { color: "var(--muted-foreground)" },
  toastViewportAnchored: { outlineStyle: "none" },
  toastPositioner: { zIndex: 100, maxWidth: "min(16rem, var(--available-width))" },
  toastPopup: {
    position: "relative",
    textWrap: "balance",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    transitionProperty: "scale,opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  tooltip: {
    borderRadius: "0",
    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
  },
  popup: {
    borderRadius: "0",
    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  },
  compactContent: { pointerEvents: "auto", paddingInline: "0.5rem", paddingBlock: "0.25rem" },
  anchoredContent: {
    pointerEvents: "auto",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.375rem",
    overflow: "hidden",
    paddingLeft: "0.875rem",
    paddingRight: "2rem",
    paddingBlock: "0.75rem",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
  },
});

const toastManager = Toast.createToastManager();
const anchoredToastManager = Toast.createToastManager();

const TOAST_ICONS = {
  error: CircleAlertIcon,
  info: InfoIcon,
  loading: LoaderCircleIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
} as const;

type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

interface ToastProviderProps extends Toast.Provider.Props {
  position?: ToastPosition;
}

function ToastProvider({ children, position = "bottom-right", ...props }: ToastProviderProps) {
  return (
    <Toast.Provider toastManager={toastManager} {...props}>
      {children}
      <Toasts position={position} />
    </Toast.Provider>
  );
}

function Toasts({ position = "bottom-right" }: { position: ToastPosition }) {
  const { toasts } = Toast.useToastManager();
  const isTop = position.startsWith("top");

  return (
    <Toast.Portal data-slot="toast-portal">
      <Toast.Viewport
        className={cn(styles.toastViewport, selectors.toastViewport)}
        data-position={position}
        data-slot="toast-viewport"
      >
        {toasts.map((toast) => {
          const Icon = toast.type ? TOAST_ICONS[toast.type as keyof typeof TOAST_ICONS] : null;

          return (
            <Toast.Root
              className={cn(styles.root, selectors.root)}
              data-position={position}
              key={toast.id}
              swipeDirection={
                position.includes("center")
                  ? [isTop ? "up" : "down"]
                  : position.includes("left")
                    ? ["left", isTop ? "up" : "down"]
                    : ["right", isTop ? "up" : "down"]
              }
              toast={toast}
            >
              <Toast.Close {...stylex.props(styles.toastClose)} data-slot="toast-close">
                <XIcon {...stylex.props(styles.xIcon)} />
              </Toast.Close>
              <Toast.Content className={cn(styles.content, selectors.content)}>
                <div {...stylex.props(styles.message)}>
                  {Icon && (
                    <div className={selectors.toastIcon} data-slot="toast-icon">
                      <Icon className={selectors.icon} />
                    </div>
                  )}

                  <div {...stylex.props(styles.column)}>
                    <Toast.Title {...stylex.props(styles.medium)} data-slot="toast-title" />
                    <Toast.Description {...stylex.props(styles.muted)} data-slot="toast-description" />
                  </div>
                </div>
                {toast.actionProps && (
                  <Toast.Action className={cn(buttonVariants({ size: "xs" }))} data-slot="toast-action">
                    {toast.actionProps.children}
                  </Toast.Action>
                )}
              </Toast.Content>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

function AnchoredToastProvider({ children, ...props }: Toast.Provider.Props) {
  return (
    <Toast.Provider toastManager={anchoredToastManager} {...props}>
      {children}
      <AnchoredToasts />
    </Toast.Provider>
  );
}

function AnchoredToasts() {
  const { toasts } = Toast.useToastManager();

  return (
    <Toast.Portal data-slot="toast-portal-anchored">
      <Toast.Viewport
        {...stylex.props(styles.toastViewportAnchored)}
        data-slot="toast-viewport-anchored"
      >
        {toasts.map((toast) => {
          const Icon = toast.type ? TOAST_ICONS[toast.type as keyof typeof TOAST_ICONS] : null;
          const tooltipStyle = (toast.data as { tooltipStyle?: boolean })?.tooltipStyle ?? false;
          const positionerProps = toast.positionerProps;

          if (!positionerProps?.anchor) {
            return null;
          }

          return (
            <Toast.Positioner
              {...stylex.props(styles.toastPositioner)}
              data-slot="toast-positioner"
              key={toast.id}
              sideOffset={positionerProps.sideOffset ?? 4}
              toast={toast}
            >
              <Toast.Root
                className={cn(
                  styles.toastPopup,
                  selectors.toastPopup,
                  tooltipStyle ? [styles.tooltip, selectors.tooltip] : [styles.popup, selectors.popup],
                )}
                data-slot="toast-popup"
                toast={toast}
              >
                {tooltipStyle ? (
                  <Toast.Content {...stylex.props(styles.compactContent)}>
                    <Toast.Title data-slot="toast-title" />
                  </Toast.Content>
                ) : (
                  <>
                    <Toast.Close {...stylex.props(styles.toastClose)} data-slot="toast-close">
                      <XIcon {...stylex.props(styles.xIcon)} />
                    </Toast.Close>
                    <Toast.Content {...stylex.props(styles.anchoredContent)}>
                      <div {...stylex.props(styles.message)}>
                        {Icon && (
                          <div className={selectors.toastIcon} data-slot="toast-icon">
                            <Icon className={selectors.icon} />
                          </div>
                        )}

                        <div {...stylex.props(styles.column)}>
                          <Toast.Title {...stylex.props(styles.medium)} data-slot="toast-title" />
                          <Toast.Description
                            {...stylex.props(styles.muted)}
                            data-slot="toast-description"
                          />
                        </div>
                      </div>
                      {toast.actionProps && (
                        <Toast.Action
                          className={cn(buttonVariants({ size: "xs" }))}
                          data-slot="toast-action"
                        >
                          {toast.actionProps.children}
                        </Toast.Action>
                      )}
                    </Toast.Content>
                  </>
                )}
              </Toast.Root>
            </Toast.Positioner>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

export { ToastProvider, type ToastPosition, toastManager, AnchoredToastProvider, anchoredToastManager };

"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./popover.module.css";
import { cn } from "@/lib/utils";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

const styles = stylex.create({
  popoverPositioner: {
    zIndex: 50,
    height: "var(--positioner-height)",
    width: "var(--positioner-width)",
    maxWidth: "var(--available-width)",
    transitionProperty: "top,left,right,bottom,transform",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  popoverPopup: {
    position: "relative",
    display: "flex",
    height: "var(--popup-height,auto)",
    width: "var(--popup-width,auto)",
    transformOrigin: "var(--transform-origin)",
    borderRadius: "0",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    transitionProperty: "width,height,scale,opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  popoverPopupTooltipStyle: {
    width: "fit-content",
    textWrap: "balance",
    borderRadius: "0",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
  },
  popoverViewport: {
    position: "relative",
    width: "100%",
    height: "100%",
    maxHeight: "var(--available-height)",
    overflow: "clip",
    paddingInline: "var(--viewport-inline-padding)",
    paddingBlock: "1rem",
    outlineStyle: "none",
    "--viewport-inline-padding": "1rem",
  },
  popoverViewportTooltipStyle: { paddingBlock: "0.25rem", "--viewport-inline-padding": "0.5rem" },
  popoverTitle: { fontWeight: 600, fontSize: "1.125rem", lineHeight: 1 },
});

const PopoverCreateHandle = PopoverPrimitive.createHandle;

const Popover = PopoverPrimitive.Root;

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverPopup({
  children,
  className,
  side = "bottom",
  align = "center",
  sideOffset = 4,
  alignOffset = 0,
  tooltipStyle = false,
  ...props
}: PopoverPrimitive.Popup.Props & {
  side?: PopoverPrimitive.Positioner.Props["side"];
  align?: PopoverPrimitive.Positioner.Props["align"];
  sideOffset?: PopoverPrimitive.Positioner.Props["sideOffset"];
  alignOffset?: PopoverPrimitive.Positioner.Props["alignOffset"];
  tooltipStyle?: boolean;
}) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        className={cn(styles.popoverPositioner, selectors.popoverPositioner)}
        data-slot="popover-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <PopoverPrimitive.Popup
          className={cn(
            styles.popoverPopup,
            selectors.popoverPopup,
            tooltipStyle && [styles.popoverPopupTooltipStyle, selectors.popoverPopupTooltipStyle],
            className,
          )}
          data-slot="popover-popup"
          {...props}
        >
          <PopoverPrimitive.Viewport
            className={cn(
              styles.popoverViewport,
              selectors.popoverViewport,
              tooltipStyle
                ? styles.popoverViewportTooltipStyle
                : selectors.popoverViewportOtherTooltipStyle,
            )}
            data-slot="popover-viewport"
          >
            {children}
          </PopoverPrimitive.Viewport>
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

function PopoverClose({ ...props }: PopoverPrimitive.Close.Props) {
  return <PopoverPrimitive.Close data-slot="popover-close" {...props} />;
}

function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      className={cn(styles.popoverTitle, className)}
      data-slot="popover-title"
      {...props}
    />
  );
}

function PopoverDescription({ className, ...props }: PopoverPrimitive.Description.Props) {
  return (
    <PopoverPrimitive.Description
      className={cn(shared.description, className)}
      data-slot="popover-description"
      {...props}
    />
  );
}

export {
  PopoverCreateHandle,
  Popover,
  PopoverTrigger,
  PopoverPopup,
  PopoverPopup as PopoverContent,
  PopoverTitle,
  PopoverDescription,
  PopoverClose,
};

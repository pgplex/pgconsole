"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./tooltip.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";

const styles = stylex.create({
  tooltipPositioner: {
    zIndex: 50,
    height: "var(--positioner-height)",
    width: "var(--positioner-width)",
    maxWidth: "var(--available-width)",
    transitionProperty: "top,left,right,bottom,transform",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  tooltipPopup: {
    position: "relative",
    display: "flex",
    height: "var(--popup-height,auto)",
    width: "var(--popup-width,auto)",
    transformOrigin: "var(--transform-origin)",
    textWrap: "balance",
    borderRadius: "0",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
    transitionProperty: "width,height,scale,opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  tooltipViewport: {
    position: "relative",
    width: "100%",
    height: "100%",
    overflow: "clip",
    paddingInline: "var(--viewport-inline-padding)",
    paddingBlock: "0.25rem",
    "--viewport-inline-padding": "0.5rem",
  },
});

const TooltipCreateHandle = TooltipPrimitive.createHandle;

const TooltipProvider = TooltipPrimitive.Provider;

const Tooltip = TooltipPrimitive.Root;

function TooltipTrigger({ delay = 0, ...props }: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" delay={delay} {...props} />;
}

function TooltipPopup({
  xstyle,
  className,
  align = "center",
  sideOffset = 4,
  side = "top",
  children,
  ...props
}: TooltipPrimitive.Popup.Props & {
  align?: TooltipPrimitive.Positioner.Props["align"];
  side?: TooltipPrimitive.Positioner.Props["side"];
  sideOffset?: TooltipPrimitive.Positioner.Props["sideOffset"];
} & StyleProps) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        align={align}
        className={cn(styles.tooltipPositioner, selectors.tooltipPositioner)}
        data-slot="tooltip-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <TooltipPrimitive.Popup
          className={cn(styles.tooltipPopup, selectors.tooltipPopup, xstyle, className)}
          data-slot="tooltip-popup"
          {...props}
        >
          <TooltipPrimitive.Viewport
            className={cn(styles.tooltipViewport, selectors.tooltipViewport)}
            data-slot="tooltip-viewport"
          >
            {children}
          </TooltipPrimitive.Viewport>
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

export {
  TooltipCreateHandle,
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipPopup,
  TooltipPopup as TooltipContent,
};

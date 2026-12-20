"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./preview-card.module.css";
import { cn } from "@/lib/utils";

import { PreviewCard as PreviewCardPrimitive } from "@base-ui/react/preview-card";

const styles = stylex.create({
  previewCardPositioner: { zIndex: 50 },
  previewCardContent: {
    position: "relative",
    display: "flex",
    width: "16rem",
    transformOrigin: "var(--transform-origin)",
    textWrap: "balance",
    borderRadius: "var(--radius-popup)",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    padding: "1rem",
    color: "var(--popover-foreground)",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    transitionProperty: "scale,opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
});

const PreviewCard = PreviewCardPrimitive.Root;

function PreviewCardTrigger({ ...props }: PreviewCardPrimitive.Trigger.Props) {
  return <PreviewCardPrimitive.Trigger data-slot="preview-card-trigger" {...props} />;
}

function PreviewCardPopup({
  className,
  children,
  align = "center",
  sideOffset = 4,
  ...props
}: PreviewCardPrimitive.Popup.Props & {
  align?: PreviewCardPrimitive.Positioner.Props["align"];
  sideOffset?: PreviewCardPrimitive.Positioner.Props["sideOffset"];
}) {
  return (
    <PreviewCardPrimitive.Portal>
      <PreviewCardPrimitive.Positioner
        align={align}
        {...stylex.props(styles.previewCardPositioner)}
        data-slot="preview-card-positioner"
        sideOffset={sideOffset}
      >
        <PreviewCardPrimitive.Popup
          className={cn(styles.previewCardContent, selectors.previewCardContent, className)}
          data-slot="preview-card-content"
          {...props}
        >
          {children}
        </PreviewCardPrimitive.Popup>
      </PreviewCardPrimitive.Positioner>
    </PreviewCardPrimitive.Portal>
  );
}

export {
  PreviewCard,
  PreviewCard as HoverCard,
  PreviewCardTrigger,
  PreviewCardTrigger as HoverCardTrigger,
  PreviewCardPopup,
  PreviewCardPopup as HoverCardContent,
};

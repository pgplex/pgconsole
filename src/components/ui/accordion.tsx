"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./accordion.module.css";
import { cn } from "@/lib/utils";

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { ChevronDownIcon } from "lucide-react";

const styles = stylex.create({
  accordionItem: { borderBottomWidth: { default: "1px", ":last-child": "0" } },
  row: { display: "flex" },
  accordionTrigger: {
    display: "flex",
    flex: "1 1 0%",
    cursor: "pointer",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "1rem",
    borderRadius: "0",
    paddingBlock: "1rem",
    textAlign: "left",
    fontWeight: 500,
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
    outlineStyle: "none",
    transitionProperty: "all",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    boxShadow: { default: null, ":focus-visible": "0 0 0 3px var(--ring)" },
    pointerEvents: { default: null, ":disabled": "none" },
    opacity: { default: null, ":disabled": 0.64 },
  },
  childrenChevronDownIcon: {
    pointerEvents: "none",
    width: "1rem",
    height: "1rem",
    flexShrink: 0,
    translate: "0 0.125rem",
    opacity: 0.8,
    transitionProperty: "transform, translate, scale, rotate",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "200ms",
  },
  accordionPanel: {
    height: "var(--accordion-panel-height)",
    overflow: "hidden",
    color: "var(--muted-foreground)",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
    transitionProperty: "height",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "200ms",
  },
  childrenBlock: { paddingTop: "0", paddingBottom: "1rem" },
});

function Accordion(props: AccordionPrimitive.Root.Props) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      className={cn(styles.accordionItem, className)}
      data-slot="accordion-item"
      {...props}
    />
  );
}

function AccordionTrigger({ className, children, ...props }: AccordionPrimitive.Trigger.Props) {
  return (
    <AccordionPrimitive.Header {...stylex.props(styles.row)}>
      <AccordionPrimitive.Trigger
        className={cn(styles.accordionTrigger, selectors.accordionTrigger, className)}
        data-slot="accordion-trigger"
        {...props}
      >
        {children}
        <ChevronDownIcon {...stylex.props(styles.childrenChevronDownIcon)} />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

function AccordionPanel({ className, children, ...props }: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      className={cn(
        styles.accordionPanel,
        selectors.accordionPanel,
        typeof className === "function" ? className : undefined,
      )}
      data-slot="accordion-panel"
      {...props}
    >
      <div className={cn(styles.childrenBlock, typeof className === "string" && className)}>
        {children}
      </div>
    </AccordionPrimitive.Panel>
  );
}

export {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionPanel,
  AccordionPanel as AccordionContent,
};

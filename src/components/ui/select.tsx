"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./select.module.css";
import { cn } from "@/lib/utils";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { ChevronDownIcon, ChevronsUpDownIcon, ChevronUpIcon } from "lucide-react";

const styles = stylex.create({
  selectTrigger: {
    position: "relative",
    display: "inline-flex",
    minHeight: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
    width: "100%",
    minWidth: "9rem",
    userSelect: "none",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.5rem",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    borderColor: { default: "var(--input)", ":focus-visible": "var(--ring)" },
    backgroundColor: "var(--background)",
    backgroundClip: "padding-box",
    paddingInline: "calc(0.75rem - 1px)",
    textAlign: "left",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    boxShadow: {
      default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      ":focus-visible": "0 0 0 3px var(--focus-color, currentColor)",
    },
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "150ms",
    "--focus-color": "color-mix(in oklab, var(--ring) 24%, transparent)",
  },
  selectTriggerSizeSm: {
    minHeight: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    gap: "0.375rem",
    paddingInline: "calc(0.625rem - 1px)",
  },
  selectTriggerSizeLg: { minHeight: { default: "2.5rem", "@media (width >= 40rem)": "2.25rem" } },
  chevronsUpDownIcon: {
    marginInlineEnd: "-0.25rem",
    width: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    opacity: 0.8,
  },
  selectValue: { flex: "1 1 0%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  selectPopup: {
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "scale,opacity",
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "150ms",
  },
  selectScrollUpArrow: {
    top: "0",
    zIndex: 50,
    display: "flex",
    height: "1.5rem",
    width: "100%",
    cursor: "default",
    alignItems: "center",
    justifyContent: "center",
  },
  chevronUpIcon: {
    position: "relative",
    width: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
  },
  surface: {
    position: "relative",
    display: "block",
    height: "100%",
    borderRadius: "var(--radius-popup)",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
  },
  selectList: {
    maxHeight: "var(--available-height)",
    minWidth: "var(--anchor-width)",
    overflowY: "auto",
    padding: "0.25rem",
  },
  selectScrollDownArrow: {
    bottom: "0",
    zIndex: 50,
    display: "flex",
    height: "1.5rem",
    width: "100%",
    cursor: "default",
    alignItems: "center",
    justifyContent: "center",
  },
  selectItem: {
    display: "grid",
    minHeight: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    cursor: "pointer",
    gridTemplateColumns: "1rem 1fr",
    alignItems: "center",
    gap: "0.5rem",
    borderRadius: "var(--radius-sm)",
    paddingBlock: "0.25rem",
    paddingInlineStart: "0.5rem",
    paddingInlineEnd: "1rem",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
  },
  itemIndicator: { gridColumnStart: 1 },
  childrenItemText: { gridColumnStart: 2, minWidth: "0" },
});

const Select = SelectPrimitive.Root;

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: "sm" | "default" | "lg";
}) {
  return (
    <SelectPrimitive.Trigger
      className={cn(
        styles.selectTrigger,
        selectors.selectTrigger,
        size === "sm" && styles.selectTriggerSizeSm,
        size === "lg" && styles.selectTriggerSizeLg,
        className,
      )}
      data-slot="select-trigger"
      {...props}
    >
      {children}
      <SelectPrimitive.Icon data-slot="select-icon">
        <ChevronsUpDownIcon {...stylex.props(styles.chevronsUpDownIcon)} />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      className={cn(styles.selectValue, selectors.selectValue, className)}
      data-slot="select-value"
      {...props}
    />
  );
}

function SelectPopup({
  className,
  children,
  sideOffset = 4,
  alignItemWithTrigger = true,
  ...props
}: SelectPrimitive.Popup.Props & {
  sideOffset?: SelectPrimitive.Positioner.Props["sideOffset"];
  alignItemWithTrigger?: SelectPrimitive.Positioner.Props["alignItemWithTrigger"];
}) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        alignItemWithTrigger={alignItemWithTrigger}
        {...stylex.props(shared.listPositioner)}
        data-slot="select-positioner"
        sideOffset={sideOffset}
      >
        <SelectPrimitive.Popup
          className={cn(
            styles.selectPopup,
            selectors.selectPopup,
            typeof className === "function" ? className : undefined,
          )}
          data-slot="select-popup"
          {...props}
        >
          <SelectPrimitive.ScrollUpArrow
            className={cn(styles.selectScrollUpArrow, selectors.selectScrollUpArrow)}
            data-slot="select-scroll-up-arrow"
          >
            <ChevronUpIcon {...stylex.props(styles.chevronUpIcon)} />
          </SelectPrimitive.ScrollUpArrow>
          <span className={cn(styles.surface, selectors.surface)}>
            <SelectPrimitive.List
              className={cn(styles.selectList, typeof className === "string" && className)}
              data-slot="select-list"
            >
              {children}
            </SelectPrimitive.List>
          </span>
          <SelectPrimitive.ScrollDownArrow
            className={cn(styles.selectScrollDownArrow, selectors.selectScrollDownArrow)}
            data-slot="select-scroll-down-arrow"
          >
            <ChevronDownIcon {...stylex.props(styles.chevronUpIcon)} />
          </SelectPrimitive.ScrollDownArrow>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({ className, children, ...props }: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      className={cn(styles.selectItem, selectors.selectItem, className)}
      data-slot="select-item"
      {...props}
    >
      <SelectPrimitive.ItemIndicator {...stylex.props(styles.itemIndicator)}>
        <svg
          fill="none"
          height="24"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
          width="24"
          xmlns="http://www.w3.org/1500/svg"
        >
          <path d="M5.252 12.7 10.2 18.63 18.748 5.37" />
        </svg>
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText {...stylex.props(styles.childrenItemText)}>
        {children}
      </SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      className={cn(shared.menuSeparator, className)}
      data-slot="select-separator"
      {...props}
    />
  );
}

function SelectGroup(props: SelectPrimitive.Group.Props) {
  return <SelectPrimitive.Group data-slot="select-group" {...props} />;
}

function SelectGroupLabel(props: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      {...stylex.props(shared.groupLabel)}
      data-slot="select-group-label"
      {...props}
    />
  );
}

export {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectPopup as SelectContent,
  SelectItem,
  SelectSeparator,
  SelectGroup,
  SelectGroupLabel,
};

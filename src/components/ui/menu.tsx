"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./menu.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { ChevronRightIcon } from "lucide-react";
import type * as React from "react";

const styles = stylex.create({
  menuPositioner: { zIndex: 50 },
  menuPopup: {
    position: "relative",
    display: "flex",
    minWidth: "8rem",
    transformOrigin: "var(--transform-origin)",
    borderRadius: "var(--radius-popup)",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    boxShadow: "var(--shadow-popup)",
    outlineStyle: { default: "none", ":focus": "none" },
    transitionProperty: "scale,opacity",
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "150ms",
  },
  childrenBlock: {
    maxHeight: "var(--available-height)",
    width: "100%",
    overflowY: "auto",
    padding: "0.25rem",
  },
  menuItem: {
    display: "flex",
    minHeight: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    cursor: "pointer",
    userSelect: "none",
    alignItems: "center",
    gap: "0.5rem",
    borderRadius: "var(--radius-sm)",
    paddingInline: "0.5rem",
    paddingBlock: "0.25rem",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
  },
  menuCheckboxItem: {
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
  checkboxItemIndicator: { gridColumnStart: 1 },
  childrenText: { gridColumnStart: 2 },
  menuShortcut: {
    marginInlineStart: "auto",
    fontWeight: 500,
    color: "color-mix(in oklab, var(--muted-foreground) 72%, transparent)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    letterSpacing: "0.1em",
  },
  menuSubTrigger: {
    display: "flex",
    minHeight: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    alignItems: "center",
    gap: "0.5rem",
    borderRadius: "var(--radius-sm)",
    paddingInline: "0.5rem",
    paddingBlock: "0.25rem",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
  },
  childrenChevronRightIcon: { marginInlineEnd: "-0.125rem", marginInlineStart: "auto", opacity: 0.8 },
});

const Menu = MenuPrimitive.Root;

const MenuPortal = MenuPrimitive.Portal;

function MenuTrigger(props: MenuPrimitive.Trigger.Props) {
  return <MenuPrimitive.Trigger data-slot="menu-trigger" {...props} />;
}

function MenuPopup({
  children,
  xstyle,
  className,
  sideOffset = 4,
  align = "center",
  alignOffset,
  side = "bottom",
  ...props
}: MenuPrimitive.Popup.Props & {
  align?: MenuPrimitive.Positioner.Props["align"];
  sideOffset?: MenuPrimitive.Positioner.Props["sideOffset"];
  alignOffset?: MenuPrimitive.Positioner.Props["alignOffset"];
  side?: MenuPrimitive.Positioner.Props["side"];
} & StyleProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        {...stylex.props(styles.menuPositioner)}
        data-slot="menu-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          className={cn(styles.menuPopup, selectors.menuPopup, xstyle, className)}
          data-slot="menu-popup"
          {...props}
        >
          <div {...stylex.props(styles.childrenBlock)}>{children}</div>
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

function MenuGroup(props: MenuPrimitive.Group.Props) {
  return <MenuPrimitive.Group data-slot="menu-group" {...props} />;
}

function MenuItem({
  xstyle,
  className,
  inset,
  variant = "default",
  ...props
}: MenuPrimitive.Item.Props & {
  inset?: boolean;
  variant?: "default" | "destructive";
} & StyleProps) {
  return (
    <MenuPrimitive.Item
      className={cn(styles.menuItem, selectors.menuItem, xstyle, className)}
      data-inset={inset}
      data-slot="menu-item"
      data-variant={variant}
      {...props}
    />
  );
}

function MenuCheckboxItem({ className, children, checked, ...props }: MenuPrimitive.CheckboxItem.Props) {
  return (
    <MenuPrimitive.CheckboxItem
      checked={checked}
      className={cn(styles.menuCheckboxItem, selectors.menuCheckboxItem, className)}
      data-slot="menu-checkbox-item"
      {...props}
    >
      <MenuPrimitive.CheckboxItemIndicator {...stylex.props(styles.checkboxItemIndicator)}>
        <svg
          fill="none"
          height="24"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
          width="24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M5.252 12.7 10.2 18.63 18.748 5.37" />
        </svg>
      </MenuPrimitive.CheckboxItemIndicator>
      <span {...stylex.props(styles.childrenText)}>{children}</span>
    </MenuPrimitive.CheckboxItem>
  );
}

function MenuRadioGroup(props: MenuPrimitive.RadioGroup.Props) {
  return <MenuPrimitive.RadioGroup data-slot="menu-radio-group" {...props} />;
}

function MenuRadioItem({ className, children, ...props }: MenuPrimitive.RadioItem.Props) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(styles.menuCheckboxItem, selectors.menuCheckboxItem, className)}
      data-slot="menu-radio-item"
      {...props}
    >
      <MenuPrimitive.RadioItemIndicator {...stylex.props(styles.checkboxItemIndicator)}>
        <svg
          fill="none"
          height="24"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
          width="24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M5.252 12.7 10.2 18.63 18.748 5.37" />
        </svg>
      </MenuPrimitive.RadioItemIndicator>
      <span {...stylex.props(styles.childrenText)}>{children}</span>
    </MenuPrimitive.RadioItem>
  );
}

function MenuGroupLabel({
  className,
  inset,
  ...props
}: MenuPrimitive.GroupLabel.Props & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.GroupLabel
      className={cn(shared.groupLabel, selectors.menuLabel, className)}
      data-inset={inset}
      data-slot="menu-label"
      {...props}
    />
  );
}

function MenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      className={cn(shared.menuSeparator, className)}
      data-slot="menu-separator"
      {...props}
    />
  );
}

function MenuShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return <span className={cn(styles.menuShortcut, className)} data-slot="menu-shortcut" {...props} />;
}

function MenuSub(props: MenuPrimitive.SubmenuRoot.Props) {
  return <MenuPrimitive.SubmenuRoot data-slot="menu-sub" {...props} />;
}

function MenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: MenuPrimitive.SubmenuTrigger.Props & {
  inset?: boolean;
}) {
  return (
    <MenuPrimitive.SubmenuTrigger
      className={cn(styles.menuSubTrigger, selectors.menuSubTrigger, className)}
      data-inset={inset}
      data-slot="menu-sub-trigger"
      {...props}
    >
      {children}
      <ChevronRightIcon {...stylex.props(styles.childrenChevronRightIcon)} />
    </MenuPrimitive.SubmenuTrigger>
  );
}

function MenuSubPopup({
  className,
  sideOffset = 0,
  alignOffset,
  align = "start",
  ...props
}: MenuPrimitive.Popup.Props & {
  align?: MenuPrimitive.Positioner.Props["align"];
  sideOffset?: MenuPrimitive.Positioner.Props["sideOffset"];
  alignOffset?: MenuPrimitive.Positioner.Props["alignOffset"];
}) {
  const defaultAlignOffset = align !== "center" ? -5 : undefined;

  return (
    <MenuPopup
      align={align}
      alignOffset={alignOffset ?? defaultAlignOffset}
      className={className}
      data-slot="menu-sub-content"
      side="inline-end"
      sideOffset={sideOffset}
      {...props}
    />
  );
}

export {
  Menu,
  Menu as DropdownMenu,
  MenuPortal,
  MenuPortal as DropdownMenuPortal,
  MenuTrigger,
  MenuTrigger as DropdownMenuTrigger,
  MenuPopup,
  MenuPopup as DropdownMenuContent,
  MenuGroup,
  MenuGroup as DropdownMenuGroup,
  MenuItem,
  MenuItem as DropdownMenuItem,
  MenuCheckboxItem,
  MenuCheckboxItem as DropdownMenuCheckboxItem,
  MenuRadioGroup,
  MenuRadioGroup as DropdownMenuRadioGroup,
  MenuRadioItem,
  MenuRadioItem as DropdownMenuRadioItem,
  MenuGroupLabel,
  MenuGroupLabel as DropdownMenuLabel,
  MenuSeparator,
  MenuSeparator as DropdownMenuSeparator,
  MenuShortcut,
  MenuShortcut as DropdownMenuShortcut,
  MenuSub,
  MenuSub as DropdownMenuSub,
  MenuSubTrigger,
  MenuSubTrigger as DropdownMenuSubTrigger,
  MenuSubPopup,
  MenuSubPopup as DropdownMenuSubContent,
};

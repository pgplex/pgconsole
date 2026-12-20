"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./autocomplete.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import { ChevronsUpDownIcon, XIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

const styles = stylex.create({
  inputContainer: { position: "relative", width: "100%" },
  autocompleteStartAddon: {
    pointerEvents: "none",
    position: "absolute",
    insetBlock: "0",
    insetInlineStart: "1px",
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    paddingInlineStart: "calc(0.75rem - 1px)",
    opacity: 0.8,
  },
  autocompleteTrigger: {
    translate: "0 -50%",
    position: "absolute",
    top: "50%",
    display: "inline-flex",
    width: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    height: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    flexShrink: 0,
    cursor: "pointer",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    borderColor: "transparent",
    opacity: { default: 0.8, "@media (hover: hover)": { default: null, ":hover": 1 } },
    outlineStyle: "none",
    transitionProperty:
      "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  compactTrigger: { insetInlineEnd: "0" },
  regularTrigger: { insetInlineEnd: "0.125rem" },
  popupFrame: {
    position: "relative",
    display: "flex",
    maxHeight: "100%",
    transformOrigin: "var(--transform-origin)",
    borderRadius: "var(--radius-popup)",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    transitionProperty: "scale,opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  autocompletePopup: {
    display: "flex",
    maxHeight: "min(var(--available-height), 23rem)",
    width: "var(--anchor-width)",
    maxWidth: "var(--available-width)",
    flexDirection: "column",
  },
  autocompleteItem: {
    display: "flex",
    minHeight: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    cursor: "default",
    userSelect: "none",
    alignItems: "center",
    borderRadius: "var(--radius-sm)",
    paddingInline: "0.5rem",
    paddingBlock: "0.25rem",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
  },
  autocompleteSeparator: {
    marginInline: "0.5rem",
    marginBlock: "0.25rem",
    height: "1px",
    backgroundColor: "var(--border)",
    display: { default: null, ":last-child": "none" },
  },
  autocompleteEmpty: {
    textAlign: "center",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    color: "var(--muted-foreground)",
  },
  autocompleteClear: {
    translate: "0 -50%",
    position: "absolute",
    insetInlineEnd: "0.125rem",
    top: "50%",
    display: "inline-flex",
    width: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    height: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    flexShrink: 0,
    cursor: "pointer",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    borderColor: "transparent",
    opacity: { default: 0.8, "@media (hover: hover)": { default: null, ":hover": 1 } },
    outlineStyle: "none",
    transitionProperty: "color,background-color,box-shadow,opacity",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  autocompleteStatus: {
    paddingInline: "0.75rem",
    paddingBlock: "0.5rem",
    fontWeight: 500,
    color: "var(--muted-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    margin: { default: null, ":empty": "0" },
    padding: { default: null, ":empty": "0" },
  },
});

const Autocomplete = AutocompletePrimitive.Root;

function AutocompleteInput({
  className,
  showTrigger = false,
  showClear = false,
  startAddon,
  size,
  ...props
}: Omit<AutocompletePrimitive.Input.Props, "size"> & {
  showTrigger?: boolean;
  showClear?: boolean;
  startAddon?: React.ReactNode;
  size?: "sm" | "default" | "lg" | number;
  ref?: React.Ref<HTMLInputElement>;
}) {
  const sizeValue = (size ?? "default") as "sm" | "default" | "lg" | number;

  return (
    <div {...stylex.props(styles.inputContainer)}>
      {startAddon && (
        <div
          aria-hidden="true"
          className={cn(styles.autocompleteStartAddon, selectors.autocompleteStartAddon)}
          data-slot="autocomplete-start-addon"
        >
          {startAddon}
        </div>
      )}
      <AutocompletePrimitive.Input
        className={cn(
          !!startAddon && selectors.autocompleteInputStartAddon,
          sizeValue === "sm" ? selectors.compactInput : selectors.regularInput,
          className,
        )}
        data-slot="autocomplete-input"
        render={<Input size={sizeValue} />}
        {...props}
      />
      {showTrigger && (
        <AutocompleteTrigger
          className={cn(
            styles.autocompleteTrigger,
            selectors.autocompleteTrigger,
            sizeValue === "sm" ? styles.compactTrigger : styles.regularTrigger,
          )}
        >
          <ChevronsUpDownIcon />
        </AutocompleteTrigger>
      )}
      {showClear && (
        <AutocompleteClear
          className={cn(
            styles.autocompleteTrigger,
            selectors.autocompleteTrigger,
            sizeValue === "sm" ? styles.compactTrigger : styles.regularTrigger,
          )}
        >
          <XIcon />
        </AutocompleteClear>
      )}
    </div>
  );
}

function AutocompletePopup({
  className,
  children,
  sideOffset = 4,
  ...props
}: AutocompletePrimitive.Popup.Props & {
  sideOffset?: number;
}) {
  return (
    <AutocompletePrimitive.Portal>
      <AutocompletePrimitive.Positioner
        {...stylex.props(shared.listPositioner)}
        data-slot="autocomplete-positioner"
        sideOffset={sideOffset}
      >
        <span
          className={cn(
            styles.popupFrame,
            selectors.popupFrame,
            typeof className === "string" && className,
          )}
        >
          <AutocompletePrimitive.Popup
            className={cn(
              styles.autocompletePopup,
              typeof className === "function" ? className : undefined,
            )}
            data-slot="autocomplete-popup"
            {...props}
          >
            {children}
          </AutocompletePrimitive.Popup>
        </span>
      </AutocompletePrimitive.Positioner>
    </AutocompletePrimitive.Portal>
  );
}

function AutocompleteItem({
  xstyle,
  className,
  children,
  ...props
}: AutocompletePrimitive.Item.Props & StyleProps) {
  return (
    <AutocompletePrimitive.Item
      className={cn(styles.autocompleteItem, selectors.autocompleteItem, xstyle, className)}
      data-slot="autocomplete-item"
      {...props}
    >
      {children}
    </AutocompletePrimitive.Item>
  );
}

function AutocompleteSeparator({
  xstyle,
  className,
  ...props
}: AutocompletePrimitive.Separator.Props & StyleProps) {
  return (
    <AutocompletePrimitive.Separator
      className={cn(styles.autocompleteSeparator, xstyle, className)}
      data-slot="autocomplete-separator"
      {...props}
    />
  );
}

function AutocompleteGroup({ className, ...props }: AutocompletePrimitive.Group.Props) {
  return (
    <AutocompletePrimitive.Group
      className={cn(selectors.autocompleteGroup, className)}
      data-slot="autocomplete-group"
      {...props}
    />
  );
}

function AutocompleteGroupLabel({ className, ...props }: AutocompletePrimitive.GroupLabel.Props) {
  return (
    <AutocompletePrimitive.GroupLabel
      className={cn(shared.groupLabel, className)}
      data-slot="autocomplete-group-label"
      {...props}
    />
  );
}

function AutocompleteEmpty({
  xstyle,
  className,
  ...props
}: AutocompletePrimitive.Empty.Props & StyleProps) {
  return (
    <AutocompletePrimitive.Empty
      className={cn(styles.autocompleteEmpty, selectors.autocompleteEmpty, xstyle, className)}
      data-slot="autocomplete-empty"
      {...props}
    />
  );
}

function AutocompleteRow({ className, ...props }: AutocompletePrimitive.Row.Props) {
  return <AutocompletePrimitive.Row className={className} data-slot="autocomplete-row" {...props} />;
}

function AutocompleteValue({ ...props }: AutocompletePrimitive.Value.Props) {
  return <AutocompletePrimitive.Value data-slot="autocomplete-value" {...props} />;
}

function AutocompleteList({
  xstyle,
  className,
  ...props
}: AutocompletePrimitive.List.Props & StyleProps) {
  return (
    <ScrollArea scrollbarGutter scrollFade>
      <AutocompletePrimitive.List
        className={cn(selectors.autocompleteList, xstyle, className)}
        data-slot="autocomplete-list"
        {...props}
      />
    </ScrollArea>
  );
}

function AutocompleteClear({ className, ...props }: AutocompletePrimitive.Clear.Props) {
  return (
    <AutocompletePrimitive.Clear
      className={cn(styles.autocompleteClear, selectors.autocompleteClear, className)}
      data-slot="autocomplete-clear"
      {...props}
    >
      <XIcon />
    </AutocompletePrimitive.Clear>
  );
}

function AutocompleteStatus({ className, ...props }: AutocompletePrimitive.Status.Props) {
  return (
    <AutocompletePrimitive.Status
      className={cn(styles.autocompleteStatus, className)}
      data-slot="autocomplete-status"
      {...props}
    />
  );
}

function AutocompleteCollection({ ...props }: AutocompletePrimitive.Collection.Props) {
  return <AutocompletePrimitive.Collection data-slot="autocomplete-collection" {...props} />;
}

function AutocompleteTrigger({ className, ...props }: AutocompletePrimitive.Trigger.Props) {
  return (
    <AutocompletePrimitive.Trigger className={className} data-slot="autocomplete-trigger" {...props} />
  );
}

export {
  Autocomplete,
  AutocompleteInput,
  AutocompleteTrigger,
  AutocompletePopup,
  AutocompleteItem,
  AutocompleteSeparator,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteEmpty,
  AutocompleteValue,
  AutocompleteList,
  AutocompleteClear,
  AutocompleteStatus,
  AutocompleteRow,
  AutocompleteCollection,
};

"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./combobox.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { ChevronsUpDownIcon, XIcon } from "lucide-react";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

const styles = stylex.create({
  comboboxInput: {
    minWidth: "3rem",
    flex: "1 1 0%",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
  },
  compactInput: { paddingInlineStart: "0.375rem" },
  regularInput: { paddingInlineStart: "0.5rem" },
  inputContainer: { position: "relative", width: "100%" },
  comboboxStartAddon: {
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
  comboboxTrigger: {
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
    transitionProperty: "opacity",
    transitionTimingFunction: "var(--ease-out)",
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
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "150ms",
  },
  comboboxPopup: {
    display: "flex",
    maxHeight: "min(var(--available-height), 23rem)",
    width: "var(--anchor-width)",
    maxWidth: "var(--available-width)",
    flexDirection: "column",
  },
  comboboxItem: {
    display: "grid",
    minHeight: { default: "2rem", "@media (width >= 40rem)": "1.75rem" },
    cursor: "default",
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
  childrenBlock: { gridColumnStart: 2 },
  comboboxSeparator: {
    marginInline: "0.5rem",
    marginBlock: "0.25rem",
    height: "1px",
    backgroundColor: "var(--border)",
    display: { default: null, ":last-child": "none" },
  },
  comboboxEmpty: {
    textAlign: "center",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    color: "var(--muted-foreground)",
  },
  comboboxStatus: {
    paddingInline: "0.75rem",
    paddingBlock: "0.5rem",
    fontWeight: 500,
    color: "var(--muted-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    margin: { default: null, ":empty": "0" },
    padding: { default: null, ":empty": "0" },
  },
  comboboxChips: {
    position: "relative",
    display: "inline-flex",
    minHeight: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
    width: "100%",
    flexWrap: "wrap",
    gap: "0.25rem",
    borderRadius: "var(--radius)",
    borderWidth: "1px",
    borderColor: { default: "var(--input)", ":focus-within": "var(--ring)" },
    backgroundColor: "var(--background)",
    backgroundClip: "padding-box",
    padding: "calc(0.25rem - 1px)",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    boxShadow: {
      default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      ":focus-within": "0 0 0 3px var(--focus-color, currentColor)",
    },
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "var(--ease-out)",
    transitionDuration: "150ms",
    "--focus-color": "color-mix(in oklab, var(--ring) 24%, transparent)",
  },
  comboboxStartAddon2: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    paddingInlineStart: "0.5rem",
    opacity: 0.8,
  },
  comboboxChip: {
    display: "flex",
    alignItems: "center",
    borderRadius: "var(--radius-sm)",
    backgroundColor: "var(--accent)",
    paddingInlineStart: "0.5rem",
    fontWeight: 500,
    color: "var(--accent-foreground)",
    fontSize: { default: "0.875rem", "@media (width >= 40rem)": "0.75rem" },
    lineHeight: { default: "var(--line-height-sm)", "@media (width >= 40rem)": "var(--line-height-xs)" },
    outlineStyle: "none",
  },
  comboboxChipRemove: {
    height: "100%",
    flexShrink: 0,
    cursor: "pointer",
    paddingInline: "0.375rem",
    opacity: { default: 0.8, "@media (hover: hover)": { default: null, ":hover": 1 } },
  },
});

const ComboboxContext = React.createContext<{
  chipsRef: React.RefObject<Element | null> | null;
  multiple: boolean;
}>({
  chipsRef: null,
  multiple: false,
});

type ComboboxRootProps<ItemValue, Multiple extends boolean | undefined> = Parameters<
  typeof ComboboxPrimitive.Root<ItemValue, Multiple>
>[0];

function Combobox<ItemValue, Multiple extends boolean | undefined = false>(
  props: ComboboxPrimitive.Root.Props<ItemValue, Multiple>,
) {
  const chipsRef = React.useRef<Element | null>(null);
  return (
    <ComboboxContext.Provider value={{ chipsRef, multiple: !!props.multiple }}>
      <ComboboxPrimitive.Root {...(props as ComboboxRootProps<ItemValue, Multiple>)} />
    </ComboboxContext.Provider>
  );
}

function ComboboxInput({
  className,
  showTrigger = true,
  showClear = false,
  startAddon,
  size,
  ...props
}: Omit<ComboboxPrimitive.Input.Props, "size"> & {
  showTrigger?: boolean;
  showClear?: boolean;
  startAddon?: React.ReactNode;
  size?: "sm" | "default" | "lg" | number;
  ref?: React.Ref<HTMLInputElement>;
}) {
  const { multiple } = React.useContext(ComboboxContext);
  const sizeValue = (size ?? "default") as "sm" | "default" | "lg" | number;

  // multiple mode
  if (multiple) {
    return (
      <ComboboxPrimitive.Input
        className={cn(
          styles.comboboxInput,
          selectors.comboboxInput,
          sizeValue === "sm" ? styles.compactInput : styles.regularInput,
          className,
        )}
        data-size={typeof sizeValue === "string" ? sizeValue : undefined}
        data-slot="combobox-input"
        size={typeof sizeValue === "number" ? sizeValue : undefined}
        {...props}
      />
    );
  }

  // single mode
  return (
    <div className={cn(styles.inputContainer, selectors.inputContainer)}>
      {startAddon && (
        <div
          aria-hidden="true"
          className={cn(styles.comboboxStartAddon, selectors.comboboxStartAddon)}
          data-slot="combobox-start-addon"
        >
          {startAddon}
        </div>
      )}
      <ComboboxPrimitive.Input
        className={cn(
          !!startAddon && selectors.comboboxInputStartAddon,
          sizeValue === "sm"
            ? selectors.comboboxInputSizeValueSm2
            : selectors.comboboxInputOtherSizeValueSm2,
          className,
        )}
        data-slot="combobox-input"
        render={<Input xstyle={selectors.input} size={sizeValue} />}
        {...props}
      />
      {showTrigger && (
        <ComboboxTrigger
          className={cn(
            styles.comboboxTrigger,
            selectors.comboboxTrigger,
            sizeValue === "sm" ? styles.compactTrigger : styles.regularTrigger,
          )}
        >
          <ChevronsUpDownIcon />
        </ComboboxTrigger>
      )}
      {showClear && (
        <ComboboxClear
          className={cn(
            styles.comboboxTrigger,
            selectors.comboboxTrigger,
            sizeValue === "sm" ? styles.compactTrigger : styles.regularTrigger,
          )}
        >
          <XIcon />
        </ComboboxClear>
      )}
    </div>
  );
}

function ComboboxTrigger({ className, ...props }: ComboboxPrimitive.Trigger.Props) {
  return <ComboboxPrimitive.Trigger className={className} data-slot="combobox-trigger" {...props} />;
}

function ComboboxPopup({
  className,
  children,
  sideOffset = 4,
  ...props
}: ComboboxPrimitive.Popup.Props & {
  sideOffset?: number;
}) {
  const { chipsRef } = React.useContext(ComboboxContext);

  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        anchor={chipsRef}
        {...stylex.props(shared.listPositioner)}
        data-slot="combobox-positioner"
        sideOffset={sideOffset}
      >
        <span
          className={cn(
            styles.popupFrame,
            selectors.popupFrame,
            typeof className === "string" && className,
          )}
        >
          <ComboboxPrimitive.Popup
            className={cn(styles.comboboxPopup, typeof className === "function" ? className : undefined)}
            data-slot="combobox-popup"
            {...props}
          >
            {children}
          </ComboboxPrimitive.Popup>
        </span>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

function ComboboxItem({
  xstyle,
  className,
  children,
  ...props
}: ComboboxPrimitive.Item.Props & StyleProps) {
  return (
    <ComboboxPrimitive.Item
      className={cn(styles.comboboxItem, selectors.comboboxItem, xstyle, className)}
      data-slot="combobox-item"
      {...props}
    >
      <ComboboxPrimitive.ItemIndicator {...stylex.props(styles.itemIndicator)}>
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
      </ComboboxPrimitive.ItemIndicator>
      <div {...stylex.props(styles.childrenBlock)}>{children}</div>
    </ComboboxPrimitive.Item>
  );
}

function ComboboxSeparator({ className, ...props }: ComboboxPrimitive.Separator.Props) {
  return (
    <ComboboxPrimitive.Separator
      className={cn(styles.comboboxSeparator, className)}
      data-slot="combobox-separator"
      {...props}
    />
  );
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
  return (
    <ComboboxPrimitive.Group
      className={cn(selectors.comboboxGroup, className)}
      data-slot="combobox-group"
      {...props}
    />
  );
}

function ComboboxGroupLabel({ className, ...props }: ComboboxPrimitive.GroupLabel.Props) {
  return (
    <ComboboxPrimitive.GroupLabel
      className={cn(shared.groupLabel, className)}
      data-slot="combobox-group-label"
      {...props}
    />
  );
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      className={cn(styles.comboboxEmpty, selectors.comboboxEmpty, className)}
      data-slot="combobox-empty"
      {...props}
    />
  );
}

function ComboboxRow({ className, ...props }: ComboboxPrimitive.Row.Props) {
  return <ComboboxPrimitive.Row className={className} data-slot="combobox-row" {...props} />;
}

function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props) {
  return <ComboboxPrimitive.Value data-slot="combobox-value" {...props} />;
}

function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props) {
  return (
    <ScrollArea scrollbarGutter scrollFade>
      <ComboboxPrimitive.List
        className={cn(selectors.comboboxList, className)}
        data-slot="combobox-list"
        {...props}
      />
    </ScrollArea>
  );
}

function ComboboxClear({ className, ...props }: ComboboxPrimitive.Clear.Props) {
  return <ComboboxPrimitive.Clear className={className} data-slot="combobox-clear" {...props} />;
}

function ComboboxStatus({ className, ...props }: ComboboxPrimitive.Status.Props) {
  return (
    <ComboboxPrimitive.Status
      className={cn(styles.comboboxStatus, className)}
      data-slot="combobox-status"
      {...props}
    />
  );
}

function ComboboxCollection(props: ComboboxPrimitive.Collection.Props) {
  return <ComboboxPrimitive.Collection data-slot="combobox-collection" {...props} />;
}

function ComboboxChips({
  className,
  children,
  startAddon,
  ...props
}: ComboboxPrimitive.Chips.Props & {
  startAddon?: React.ReactNode;
}) {
  const { chipsRef } = React.useContext(ComboboxContext);

  return (
    <ComboboxPrimitive.Chips
      className={cn(styles.comboboxChips, selectors.comboboxChips, className)}
      data-slot="combobox-chips"
      onMouseDown={(e) => {
        const target = e.target as HTMLElement;
        const isChip = target.closest('[data-slot="combobox-chip"]');
        if (isChip || !chipsRef?.current) return;
        e.preventDefault();
        const input: HTMLInputElement | null = chipsRef.current.querySelector("input");
        if (input && !chipsRef.current.querySelector("input:focus")) {
          input.focus();
        }
      }}
      ref={chipsRef as React.Ref<HTMLDivElement> | null}
      {...props}
    >
      {startAddon && (
        <div
          aria-hidden="true"
          className={cn(styles.comboboxStartAddon2, selectors.comboboxStartAddon2)}
          data-slot="combobox-start-addon"
        >
          {startAddon}
        </div>
      )}
      {children}
    </ComboboxPrimitive.Chips>
  );
}

function ComboboxChip({ children, ...props }: ComboboxPrimitive.Chip.Props) {
  return (
    <ComboboxPrimitive.Chip
      className={cn(styles.comboboxChip, selectors.comboboxChip)}
      data-slot="combobox-chip"
      {...props}
    >
      {children}
      <ComboboxChipRemove />
    </ComboboxPrimitive.Chip>
  );
}

function ComboboxChipRemove(props: ComboboxPrimitive.ChipRemove.Props) {
  return (
    <ComboboxPrimitive.ChipRemove
      aria-label="Remove"
      className={cn(styles.comboboxChipRemove, selectors.comboboxChipRemove)}
      data-slot="combobox-chip-remove"
      {...props}
    >
      <XIcon />
    </ComboboxPrimitive.ChipRemove>
  );
}

export {
  Combobox,
  ComboboxInput,
  ComboboxTrigger,
  ComboboxPopup,
  ComboboxItem,
  ComboboxSeparator,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxEmpty,
  ComboboxValue,
  ComboboxList,
  ComboboxClear,
  ComboboxStatus,
  ComboboxRow,
  ComboboxCollection,
  ComboboxChips,
  ComboboxChip,
};

"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./command.module.css";
import { cn } from "@/lib/utils";

import { Dialog as CommandDialogPrimitive } from "@base-ui/react/dialog";
import { SearchIcon } from "lucide-react";
import * as React from "react";
import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteSeparator,
} from "@/components/ui/autocomplete";

const styles = stylex.create({
  commandDialogViewport: {
    position: "fixed",
    inset: "0",
    zIndex: 50,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    paddingInline: "1rem",
    paddingBlock: { default: "max(1rem, 4vh)", "@media (width >= 40rem)": "10vh" },
  },
  commandDialogPopup: {
    translate: "0 calc(calc(1.25rem * var(--nested-dialogs)) * -1)",
    position: "relative",
    gridRowStart: 2,
    display: "flex",
    maxHeight: "25rem",
    minHeight: "0",
    width: "100%",
    minWidth: "0",
    maxWidth: "36rem",
    scale: "calc(1 - 0.1 * var(--nested-dialogs))",
    flexDirection: "column",
    borderRadius: "var(--radius-popup)",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    color: "var(--popover-foreground)",
    opacity: "calc(1 - 0.1 * var(--nested-dialogs))",
    boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    transitionProperty: "scale,opacity,translate",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "200ms",
    willChange: "transform",
  },
  inputContainer: { paddingInline: "0.625rem", paddingBlock: "0.375rem" },
  autocompleteInput: { boxShadow: "none" },
  surface: {
    marginInline: "-1px",
    position: "relative",
    minHeight: "0",
    borderTopLeftRadius: "0",
    borderTopRightRadius: "0",
    borderWidth: "1px",
    backgroundColor: "var(--popover)",
    backgroundClip: "padding-box",
    boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    clipPath: "inset(0 1px)",
  },
  commandItem: { paddingBlock: "0.375rem" },
  commandSeparator: { marginBlock: "0.5rem" },
  commandShortcut: {
    marginInlineStart: "auto",
    fontWeight: 500,
    color: "color-mix(in oklab, var(--muted-foreground) 72%, transparent)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    letterSpacing: "0.1em",
  },
  commandFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.5rem",
    borderBottomRightRadius: "var(--radius-popup)",
    borderBottomLeftRadius: "var(--radius-popup)",
    paddingInline: "1.25rem",
    paddingBlock: "0.75rem",
    color: "var(--muted-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
  },
});

const CommandInputContext = React.createContext<{
  inputRef: React.RefObject<HTMLInputElement | null> | null;
}>({
  inputRef: null,
});

const CommandDialog = CommandDialogPrimitive.Root;

const CommandDialogPortal = CommandDialogPrimitive.Portal;

function CommandDialogTrigger(props: CommandDialogPrimitive.Trigger.Props) {
  return <CommandDialogPrimitive.Trigger data-slot="command-dialog-trigger" {...props} />;
}

function CommandDialogBackdrop({ className, ...props }: CommandDialogPrimitive.Backdrop.Props) {
  return (
    <CommandDialogPrimitive.Backdrop
      className={cn(shared.dialogBackdrop, selectors.commandDialogBackdrop, className)}
      data-slot="command-dialog-backdrop"
      {...props}
    />
  );
}

function CommandDialogViewport({ className, ...props }: CommandDialogPrimitive.Viewport.Props) {
  return (
    <CommandDialogPrimitive.Viewport
      className={cn(styles.commandDialogViewport, className)}
      data-slot="command-dialog-viewport"
      {...props}
    />
  );
}

function CommandDialogPopup({ className, children, ...props }: CommandDialogPrimitive.Popup.Props) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <CommandDialogPortal>
      <CommandDialogBackdrop />
      <CommandDialogViewport>
        <CommandDialogPrimitive.Popup
          className={cn(styles.commandDialogPopup, selectors.commandDialogPopup, className)}
          data-slot="command-dialog-popup"
          initialFocus={inputRef}
          {...props}
        >
          <CommandInputContext.Provider value={{ inputRef }}>{children}</CommandInputContext.Provider>
        </CommandDialogPrimitive.Popup>
      </CommandDialogViewport>
    </CommandDialogPortal>
  );
}

function Command({
  autoHighlight = "always",
  keepHighlight = true,
  open = true,
  ...props
}: React.ComponentProps<typeof Autocomplete>) {
  return (
    <Autocomplete autoHighlight={autoHighlight} keepHighlight={keepHighlight} open={open} {...props} />
  );
}

function CommandInput({
  className,
  placeholder = undefined,
  ...props
}: React.ComponentProps<typeof AutocompleteInput>) {
  const { inputRef } = React.useContext(CommandInputContext);

  return (
    <div {...stylex.props(styles.inputContainer)}>
      <AutocompleteInput
        className={cn(styles.autocompleteInput, selectors.autocompleteInput, className)}
        placeholder={placeholder}
        ref={inputRef}
        size="lg"
        startAddon={<SearchIcon />}
        {...props}
      />
    </div>
  );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof AutocompleteList>) {
  return (
    <AutocompleteList
      xstyle={selectors.commandList}
      className={className}
      data-slot="command-list"
      {...props}
    />
  );
}

function CommandEmpty({ className, ...props }: React.ComponentProps<typeof AutocompleteEmpty>) {
  return (
    <AutocompleteEmpty
      xstyle={selectors.commandEmpty}
      className={className}
      data-slot="command-empty"
      {...props}
    />
  );
}

function CommandPanel({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(styles.surface, selectors.surface, className)} {...props} />;
}

function CommandGroup({ className, ...props }: React.ComponentProps<typeof AutocompleteGroup>) {
  return <AutocompleteGroup className={className} data-slot="command-group" {...props} />;
}

function CommandGroupLabel({
  className,
  ...props
}: React.ComponentProps<typeof AutocompleteGroupLabel>) {
  return <AutocompleteGroupLabel className={className} data-slot="command-group-label" {...props} />;
}

function CommandCollection({ ...props }: React.ComponentProps<typeof AutocompleteCollection>) {
  return <AutocompleteCollection data-slot="command-collection" {...props} />;
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof AutocompleteItem>) {
  return (
    <AutocompleteItem
      xstyle={styles.commandItem}
      className={className}
      data-slot="command-item"
      {...props}
    />
  );
}

function CommandSeparator({ className, ...props }: React.ComponentProps<typeof AutocompleteSeparator>) {
  return (
    <AutocompleteSeparator
      xstyle={styles.commandSeparator}
      className={className}
      data-slot="command-separator"
      {...props}
    />
  );
}

function CommandShortcut({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <span className={cn(styles.commandShortcut, className)} data-slot="command-shortcut" {...props} />
  );
}

function CommandFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(styles.commandFooter, className)} data-slot="command-footer" {...props} />;
}

export {
  Command,
  CommandCollection,
  CommandDialog,
  CommandDialogPopup,
  CommandDialogTrigger,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandSeparator,
  CommandShortcut,
};

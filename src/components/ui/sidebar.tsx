"use client";
import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./sidebar.module.css";
import { cn } from "@/lib/utils";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { styleVariants, type VariantProps } from "@/lib/variants";
import { PanelLeftIcon } from "lucide-react";
import * as React from "react";

import { useIsMobile } from "@/hooks/use-mobile";
import { useKeyboardShortcut } from "@/hooks/use-keyboard-shortcuts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetDescription, SheetHeader, SheetPopup, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipPopup, TooltipTrigger } from "@/components/ui/tooltip";

const styles = stylex.create({
  sidebarWrapper: { display: "flex", minHeight: "100svh", width: "100%" },
  sidebar: {
    display: "flex",
    height: "100%",
    width: "var(--sidebar-width)",
    flexDirection: "column",
    backgroundColor: "var(--sidebar)",
    color: "var(--sidebar-foreground)",
  },
  mobileSidebar: {
    width: "var(--sidebar-width)",
    backgroundColor: "var(--sidebar)",
    padding: "0",
    color: "var(--sidebar-foreground)",
  },
  childrenBlock: { display: "flex", height: "100%", width: "100%", flexDirection: "column" },
  desktopSidebar: {
    display: { default: "none", "@media (width >= 48rem)": "block" },
    color: "var(--sidebar-foreground)",
  },
  sidebarGap: {
    position: "relative",
    width: "var(--sidebar-width)",
    backgroundColor: "transparent",
    transitionProperty: "width",
    transitionTimingFunction: "linear",
    transitionDuration: "200ms",
  },
  sidebarContainer: {
    position: "fixed",
    insetBlock: "0",
    zIndex: 10,
    display: { default: "none", "@media (width >= 48rem)": "flex" },
    height: "100svh",
    width: "var(--sidebar-width)",
    transitionProperty: "left,right,width",
    transitionTimingFunction: "linear",
    transitionDuration: "200ms",
  },
  leftContainer: { left: "0" },
  rightContainer: { right: "0" },
  insetContainer: { padding: "0.5rem" },
  sidebarInner: {
    display: "flex",
    height: "100%",
    width: "100%",
    flexDirection: "column",
    backgroundColor: "var(--sidebar)",
  },
  icon28: { width: "1.75rem", height: "1.75rem" },
  sidebarRail: {
    translate: "-50% 0",
    position: "absolute",
    insetBlock: "0",
    zIndex: 20,
    display: { default: "none", "@media (width >= 40rem)": "flex" },
    width: "1rem",
    transitionProperty: "all",
    transitionTimingFunction: "linear",
    transitionDuration: "150ms",
  },
  sidebarInset: {
    position: "relative",
    display: "flex",
    width: "100%",
    flex: "1 1 0%",
    flexDirection: "column",
    backgroundColor: "var(--background)",
  },
  sidebarInput: {
    height: "2rem",
    width: "100%",
    backgroundColor: "var(--background)",
    boxShadow: "none",
  },
  sidebarHeader: { display: "flex", flexDirection: "column", gap: "0.5rem", padding: "0.5rem" },
  sidebarSeparator: { marginInline: "0.5rem", width: "auto", backgroundColor: "var(--sidebar-border)" },
  sidebarContent: {
    display: "flex",
    minHeight: "0",
    flex: "1 1 0%",
    flexDirection: "column",
    gap: "0.5rem",
    overflow: "auto",
  },
  sidebarGroup: {
    position: "relative",
    display: "flex",
    width: "100%",
    minWidth: "0",
    flexDirection: "column",
    padding: "0.5rem",
  },
  groupLabel: {
    display: "flex",
    height: "2rem",
    flexShrink: 0,
    alignItems: "center",
    borderRadius: "0",
    paddingInline: "0.5rem",
    fontWeight: 500,
    color: "color-mix(in oklab, var(--sidebar-foreground) 70%, transparent)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    outlineStyle: "none",
    transitionProperty: "margin,opacity",
    transitionTimingFunction: "linear",
    transitionDuration: "200ms",
    "--focus-color": "var(--sidebar-ring)",
    outline: { default: null, "@media (forced-colors: active)": "2px solid transparent" },
    outlineOffset: { default: null, "@media (forced-colors: active)": "2px" },
    boxShadow: { default: null, ":focus-visible": "0 0 0 2px var(--focus-color, currentColor)" },
  },
  groupAction: {
    position: "absolute",
    top: "0.875rem",
    right: "0.75rem",
    display: "flex",
    aspectRatio: "1 / 1",
    width: "1.25rem",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius)",
    padding: "0",
    color: {
      default: "var(--sidebar-foreground)",
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent-foreground)" },
    },
    outlineStyle: "none",
    transitionProperty: "transform, translate, scale, rotate",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    "--focus-color": "var(--sidebar-ring)",
    outline: { default: null, "@media (forced-colors: active)": "2px solid transparent" },
    outlineOffset: { default: null, "@media (forced-colors: active)": "2px" },
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent)" },
    },
    boxShadow: { default: null, ":focus-visible": "0 0 0 2px var(--focus-color, currentColor)" },
  },
  sidebarGroupContent: { width: "100%", fontSize: "0.875rem", lineHeight: "var(--line-height-sm)" },
  sidebarMenu: {
    display: "flex",
    width: "100%",
    minWidth: "0",
    flexDirection: "column",
    gap: "0.25rem",
  },
  sidebarMenuItem: { position: "relative" },
  base: {
    display: "flex",
    width: "100%",
    alignItems: "center",
    gap: "0.5rem",
    overflow: "hidden",
    borderRadius: "var(--radius)",
    padding: "0.5rem",
    textAlign: "left",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
    outlineStyle: "none",
    transitionProperty: "width,height,padding",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    "--focus-color": "var(--sidebar-ring)",
    outline: { default: null, "@media (forced-colors: active)": "2px solid transparent" },
    outlineOffset: { default: null, "@media (forced-colors: active)": "2px" },
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent)" },
      ":active": "var(--sidebar-accent)",
    },
    color: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent-foreground)" },
      ":active": "var(--sidebar-accent-foreground)",
    },
    boxShadow: { default: null, ":focus-visible": "0 0 0 2px var(--focus-color, currentColor)" },
    pointerEvents: { default: null, ":disabled": "none" },
    opacity: { default: null, ":disabled": 0.5 },
  },
  sizeDefault: { height: "2rem", fontSize: "0.875rem", lineHeight: "var(--line-height-sm)" },
  sizeLg: { height: "3rem", fontSize: "0.875rem", lineHeight: "var(--line-height-sm)" },
  sizeSm: { height: "1.75rem", fontSize: "0.75rem", lineHeight: "var(--line-height-xs)" },
  variantDefault: {
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent)" },
    },
    color: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent-foreground)" },
    },
  },
  variantOutline: {
    backgroundColor: {
      default: "var(--background)",
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent)" },
    },
    boxShadow: {
      default: "0 0 0 1px hsl(var(--sidebar-border))",
      "@media (hover: hover)": { default: null, ":hover": "0 0 0 1px hsl(var(--sidebar-accent))" },
    },
    color: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent-foreground)" },
    },
  },
  menuAction: {
    position: "absolute",
    top: "0.375rem",
    right: "0.25rem",
    display: "flex",
    aspectRatio: "1 / 1",
    width: "1.25rem",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius)",
    padding: "0",
    color: {
      default: "var(--sidebar-foreground)",
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent-foreground)" },
    },
    outlineStyle: "none",
    transitionProperty: "transform, translate, scale, rotate",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    "--focus-color": "var(--sidebar-ring)",
    outline: { default: null, "@media (forced-colors: active)": "2px solid transparent" },
    outlineOffset: { default: null, "@media (forced-colors: active)": "2px" },
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent)" },
    },
    boxShadow: { default: null, ":focus-visible": "0 0 0 2px var(--focus-color, currentColor)" },
  },
  showOnHover: { opacity: { default: null, "@media (width >= 48rem)": 0 } },
  sidebarMenuBadge: {
    pointerEvents: "none",
    position: "absolute",
    right: "0.25rem",
    display: "flex",
    height: "1.25rem",
    minWidth: "1.25rem",
    userSelect: "none",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius-sm)",
    paddingInline: "0.25rem",
    fontWeight: 500,
    color: "var(--sidebar-foreground)",
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
    fontVariantNumeric: "tabular-nums",
  },
  sidebarMenuSkeleton: {
    display: "flex",
    height: "2rem",
    alignItems: "center",
    gap: "0.5rem",
    borderRadius: "0",
    paddingInline: "0.5rem",
  },
  skeleton: { width: "1rem", height: "1rem", borderRadius: "0" },
  skeletonText: { height: "1rem", maxWidth: "var(--skeleton-width)", flex: "1 1 0%" },
  sidebarMenuSub: {
    marginInline: "0.875rem",
    display: "flex",
    minWidth: "0",
    translate: "1px 0",
    flexDirection: "column",
    gap: "0.25rem",
    borderColor: "var(--sidebar-border)",
    borderLeftWidth: "1px",
    paddingInline: "0.625rem",
    paddingBlock: "0.125rem",
  },
  sidebarMenuSubItem: { position: "relative" },
  subButton: {
    translate: "-1px 0",
    display: "flex",
    height: "1.75rem",
    minWidth: "0",
    alignItems: "center",
    gap: "0.5rem",
    overflow: "hidden",
    borderRadius: "var(--radius)",
    paddingInline: "0.5rem",
    color: {
      default: "var(--sidebar-foreground)",
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent-foreground)" },
      ":active": "var(--sidebar-accent-foreground)",
    },
    outlineStyle: "none",
    "--focus-color": "var(--sidebar-ring)",
    outline: { default: null, "@media (forced-colors: active)": "2px solid transparent" },
    outlineOffset: { default: null, "@media (forced-colors: active)": "2px" },
    backgroundColor: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--sidebar-accent)" },
      ":active": "var(--sidebar-accent)",
    },
    boxShadow: { default: null, ":focus-visible": "0 0 0 2px var(--focus-color, currentColor)" },
    pointerEvents: { default: null, ":disabled": "none" },
    opacity: { default: null, ":disabled": 0.5 },
  },
  smallSubButton: { fontSize: "0.75rem", lineHeight: "var(--line-height-xs)" },
  mediumSubButton: { fontSize: "0.875rem", lineHeight: "var(--line-height-sm)" },
});

const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const SIDEBAR_WIDTH = "16rem";
const SIDEBAR_WIDTH_MOBILE = "18rem";
const SIDEBAR_WIDTH_ICON = "3rem";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = React.useState(false);

  // This is the internal state of the sidebar.
  // We use openProp and setOpenProp for control from outside the component.
  const [_open, _setOpen] = React.useState(defaultOpen);
  const open = openProp ?? _open;
  const setOpen = React.useCallback(
    async (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value;
      if (setOpenProp) {
        setOpenProp(openState);
      } else {
        _setOpen(openState);
      }

      // This sets the cookie to keep the sidebar state.
      await cookieStore.set({
        expires: Date.now() + SIDEBAR_COOKIE_MAX_AGE * 1000,
        name: SIDEBAR_COOKIE_NAME,
        path: "/",
        value: String(openState),
      });
    },
    [setOpenProp, open],
  );

  // Helper to toggle the sidebar.
  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open);
  }, [isMobile, setOpen]);

  // Adds a keyboard shortcut to toggle the sidebar.
  useKeyboardShortcut("sidebar-toggle", SIDEBAR_KEYBOARD_SHORTCUT, toggleSidebar, {
    modifiers: ["ctrl"],
    allowInInputs: true,
  });

  // We add a state so that we can do data-state="expanded" or "collapsed".
  // Expose the sidebar state to descendant selectors.
  const state = open ? "expanded" : "collapsed";

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      isMobile,
      open,
      openMobile,
      setOpen,
      setOpenMobile,
      state,
      toggleSidebar,
    }),
    [state, open, setOpen, isMobile, openMobile, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        className={cn([styles.sidebarWrapper, selectors.sidebarWrapper], className)}
        data-slot="sidebar-wrapper"
        style={
          {
            "--sidebar-width": SIDEBAR_WIDTH,
            "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
            ...style,
          } as React.CSSProperties
        }
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

function Sidebar({
  side = "left",
  variant = "sidebar",
  collapsible = "offcanvas",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "left" | "right";
  variant?: "sidebar" | "floating" | "inset";
  collapsible?: "offcanvas" | "icon" | "none";
}) {
  const { isMobile, state, openMobile, setOpenMobile } = useSidebar();

  if (collapsible === "none") {
    return (
      <div className={cn(styles.sidebar, className)} data-slot="sidebar" {...props}>
        {children}
      </div>
    );
  }

  if (isMobile) {
    return (
      <Sheet onOpenChange={setOpenMobile} open={openMobile} {...props}>
        <SheetPopup
          className={cn(styles.mobileSidebar, selectors.mobileSidebar)}
          data-mobile="true"
          data-sidebar="sidebar"
          data-slot="sidebar"
          side={side}
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
        >
          <SheetHeader xstyle={shared.visuallyHidden}>
            <SheetTitle>Sidebar</SheetTitle>
            <SheetDescription>Displays the mobile sidebar.</SheetDescription>
          </SheetHeader>
          <div {...stylex.props(styles.childrenBlock)}>{children}</div>
        </SheetPopup>
      </Sheet>
    );
  }

  return (
    <div
      {...stylex.props(styles.desktopSidebar)}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-side={side}
      data-slot="sidebar"
      data-state={state}
      data-variant={variant}
    >
      {/* This is what handles the sidebar gap on desktop */}
      <div
        className={cn(
          styles.sidebarGap,
          selectors.sidebarGap2,
          selectors.sidebarGap3,
          variant === "floating" || variant === "inset" ? selectors.sidebarGap4 : selectors.sidebarGap5,
        )}
        data-slot="sidebar-gap"
      />
      <div
        className={cn(
          styles.sidebarContainer,
          side === "left"
            ? [styles.leftContainer, selectors.leftContainer]
            : [styles.rightContainer, selectors.rightContainer],
          variant === "floating" || variant === "inset"
            ? [styles.insetContainer, selectors.insetContainer]
            : selectors.edgeContainer,
          className,
        )}
        data-slot="sidebar-container"
        {...props}
      >
        <div
          className={cn(styles.sidebarInner, selectors.sidebarInner)}
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function SidebarTrigger({ className, onClick, ...props }: React.ComponentProps<typeof Button>) {
  const { toggleSidebar } = useSidebar();

  return (
    <Button
      xstyle={styles.icon28}
      className={className}
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      onClick={(event) => {
        onClick?.(event);
        toggleSidebar();
      }}
      size="icon"
      variant="ghost"
      {...props}
    >
      <PanelLeftIcon />
      <span {...stylex.props(shared.visuallyHidden)}>Toggle Sidebar</span>
    </Button>
  );
}

function SidebarRail({ className, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar();

  return (
    <button
      aria-label="Toggle Sidebar"
      className={cn(
        styles.sidebarRail,
        selectors.sidebarRail,
        selectors.sidebarRail2,
        selectors.sidebarRail3,
        selectors.sidebarRail4,
        selectors.sidebarRail5,
        selectors.sidebarRail6,
        className,
      )}
      data-sidebar="rail"
      data-slot="sidebar-rail"
      onClick={toggleSidebar}
      tabIndex={-1}
      title="Toggle Sidebar"
      type="button"
      {...props}
    />
  );
}

function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      className={cn(styles.sidebarInset, selectors.sidebarInset2, className)}
      data-slot="sidebar-inset"
      {...props}
    />
  );
}

function SidebarInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <Input
      xstyle={styles.sidebarInput}
      className={className}
      data-sidebar="input"
      data-slot="sidebar-input"
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.sidebarHeader, className)}
      data-sidebar="header"
      data-slot="sidebar-header"
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.sidebarHeader, className)}
      data-sidebar="footer"
      data-slot="sidebar-footer"
      {...props}
    />
  );
}

function SidebarSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      xstyle={styles.sidebarSeparator}
      className={className}
      data-sidebar="separator"
      data-slot="sidebar-separator"
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.sidebarContent, selectors.sidebarContent, className)}
      data-sidebar="content"
      data-slot="sidebar-content"
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.sidebarGroup, className)}
      data-sidebar="group"
      data-slot="sidebar-group"
      {...props}
    />
  );
}

function SidebarGroupLabel({ className, render, ...props }: useRender.ComponentProps<"div">) {
  const defaultProps = {
    className: cn(styles.groupLabel, selectors.groupLabel, selectors.collapsedLabel, className),
    "data-sidebar": "group-label",
    "data-slot": "sidebar-group-label",
  };

  return useRender({
    defaultTagName: "div",
    props: mergeProps(defaultProps, props),
    render,
  });
}

function SidebarGroupAction({ className, render, ...props }: useRender.ComponentProps<"button">) {
  const defaultProps = {
    className: cn(
      styles.groupAction,
      selectors.groupAction,
      selectors.touchTarget,
      selectors.hideCollapsed,
      className,
    ),
    "data-sidebar": "group-action",
    "data-slot": "sidebar-group-action",
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps(defaultProps, props),
    render,
  });
}

function SidebarGroupContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.sidebarGroupContent, className)}
      data-sidebar="group-content"
      data-slot="sidebar-group-content"
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(styles.sidebarMenu, className)}
      data-sidebar="menu"
      data-slot="sidebar-menu"
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      className={cn(styles.sidebarMenuItem, className)}
      data-sidebar="menu-item"
      data-slot="sidebar-menu-item"
      {...props}
    />
  );
}

const sidebarMenuButtonVariants = styleVariants([styles.base, selectors.base], {
  defaultVariants: {
    size: "default",
    variant: "default",
  },
  variants: {
    size: {
      default: styles.sizeDefault,
      lg: [styles.sizeLg, selectors.sizeLg],
      sm: styles.sizeSm,
    },
    variant: {
      default: styles.variantDefault,
      outline: styles.variantOutline,
    },
  },
});

function SidebarMenuButton({
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  className,
  render,
  ...props
}: useRender.ComponentProps<"button"> & {
  isActive?: boolean;
  tooltip?: string | React.ComponentProps<typeof TooltipPopup>;
} & VariantProps<typeof sidebarMenuButtonVariants>) {
  const { isMobile, state } = useSidebar();

  const defaultProps = {
    className: cn(sidebarMenuButtonVariants({ size, variant }), className),
    "data-active": isActive,
    "data-sidebar": "menu-button",
    "data-size": size,
    "data-slot": "sidebar-menu-button",
  };

  const buttonProps = mergeProps<"button">(defaultProps, props);

  const buttonElement = useRender({
    defaultTagName: "button",
    props: buttonProps,
    render,
  });

  if (!tooltip) {
    return buttonElement;
  }

  if (typeof tooltip === "string") {
    tooltip = {
      children: tooltip,
    };
  }

  return (
    <Tooltip>
      <TooltipTrigger render={buttonElement as React.ReactElement<Record<string, unknown>>} />
      <TooltipPopup
        align="center"
        hidden={state !== "collapsed" || isMobile}
        side="right"
        {...tooltip}
      />
    </Tooltip>
  );
}

function SidebarMenuAction({
  className,
  showOnHover = false,
  render,
  ...props
}: useRender.ComponentProps<"button"> & {
  showOnHover?: boolean;
}) {
  const defaultProps = {
    className: cn(
      styles.menuAction,
      selectors.menuAction,
      selectors.touchTarget,
      selectors.smallOffset,
      selectors.defaultOffset,
      selectors.largeOffset,
      selectors.hideCollapsed,
      showOnHover && [styles.showOnHover, selectors.showOnHover],
      className,
    ),
    "data-sidebar": "menu-action",
    "data-slot": "sidebar-menu-action",
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(defaultProps, props),
    render,
  });
}

function SidebarMenuBadge({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        styles.sidebarMenuBadge,
        selectors.sidebarMenuBadge2,
        selectors.smallOffset,
        selectors.defaultOffset,
        selectors.largeOffset,
        selectors.hideCollapsed,
        className,
      )}
      data-sidebar="menu-badge"
      data-slot="sidebar-menu-badge"
      {...props}
    />
  );
}

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<"div"> & {
  showIcon?: boolean;
}) {
  // Random width between 50 to 90%.
  const width = React.useMemo(() => {
    return `${Math.floor(Math.random() * 40) + 50}%`;
  }, []);

  return (
    <div
      className={cn(styles.sidebarMenuSkeleton, className)}
      data-sidebar="menu-skeleton"
      data-slot="sidebar-menu-skeleton"
      {...props}
    >
      {showIcon && <Skeleton {...stylex.props(styles.skeleton)} data-sidebar="menu-skeleton-icon" />}
      <Skeleton
        className={stylex.props(styles.skeletonText).className}
        data-sidebar="menu-skeleton-text"
        style={
          {
            "--skeleton-width": width,
          } as React.CSSProperties
        }
      />
    </div>
  );
}

function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(styles.sidebarMenuSub, selectors.hideCollapsed, className)}
      data-sidebar="menu-sub"
      data-slot="sidebar-menu-sub"
      {...props}
    />
  );
}

function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      className={cn(styles.sidebarMenuSubItem, className)}
      data-sidebar="menu-sub-item"
      data-slot="sidebar-menu-sub-item"
      {...props}
    />
  );
}

function SidebarMenuSubButton({
  size = "md",
  isActive = false,
  className,
  render,
  ...props
}: useRender.ComponentProps<"a"> & {
  size?: "sm" | "md";
  isActive?: boolean;
}) {
  const defaultProps = {
    className: cn(
      styles.subButton,
      selectors.subButton,
      selectors.subButtonActive,
      size === "sm" && styles.smallSubButton,
      size === "md" && styles.mediumSubButton,
      selectors.hideCollapsed,
      className,
    ),
    "data-active": isActive,
    "data-sidebar": "menu-sub-button",
    "data-size": size,
    "data-slot": "sidebar-menu-sub-button",
  };

  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(defaultProps, props),
    render,
  });
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
};

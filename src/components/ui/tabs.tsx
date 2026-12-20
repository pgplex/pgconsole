"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./tabs.module.css";
import { cn, type StyleProps } from "@/lib/utils";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

const styles = stylex.create({
  tabs: { display: "flex", flexDirection: "column", gap: "0.5rem" },
  tabsList: {
    position: "relative",
    zIndex: 0,
    display: "flex",
    width: "fit-content",
    alignItems: "center",
    justifyContent: "center",
    columnGap: "0.125rem",
    color: "var(--muted-foreground)",
  },
  tabsListVariantDefault: {
    borderRadius: "0",
    backgroundColor: "var(--muted)",
    padding: "0.125rem",
    color: "color-mix(in oklab, var(--muted-foreground) 72%, transparent)",
  },
  tabIndicator: {
    translate: "var(--active-tab-left) calc(var(--active-tab-bottom) * -1)",
    position: "absolute",
    bottom: "0",
    left: "0",
    height: "var(--active-tab-height)",
    width: "var(--active-tab-width)",
    transitionProperty: "width,translate",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "200ms",
  },
  underlineIndicator: { zIndex: 10, backgroundColor: "var(--primary)" },
  pillIndicator: {
    zIndex: "calc(1 * -1)",
    borderRadius: "0",
    backgroundColor: "var(--background)",
    boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
  },
  tabsTrigger: {
    display: "flex",
    flexShrink: 0,
    flexGrow: 1,
    cursor: "pointer",
    alignItems: "center",
    justifyContent: "center",
    whiteSpace: "nowrap",
    borderRadius: "0",
    borderWidth: "1px",
    borderColor: "transparent",
    fontWeight: 500,
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    outlineStyle: "none",
    transitionProperty: "color,background-color,box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    boxShadow: { default: null, ":focus-visible": "0 0 0 2px var(--ring)" },

    color: {
      default: null,
      "@media (hover: hover)": { default: null, ":hover": "var(--muted-foreground)" },
    },

    height: { default: "2.25rem", "@media (width >= 40rem)": "2rem" },
    gap: "0.375rem",
    paddingInline: "calc(0.625rem - 1px)",
  },
  tabsContent: { flex: "1 1 0%", outlineStyle: "none" },
});

type TabsVariant = "default" | "underline";

function Tabs({ xstyle, className, ...props }: TabsPrimitive.Root.Props & StyleProps) {
  return (
    <TabsPrimitive.Root
      className={cn(styles.tabs, selectors.tabs, xstyle, className)}
      data-slot="tabs"
      {...props}
    />
  );
}

function TabsList({
  variant = "default",
  className,
  children,
  ...props
}: TabsPrimitive.List.Props & {
  variant?: TabsVariant;
}) {
  return (
    <TabsPrimitive.List
      className={cn(
        styles.tabsList,
        selectors.tabsList,
        variant === "default" ? styles.tabsListVariantDefault : selectors.underlineList,
        className,
      )}
      data-slot="tabs-list"
      {...props}
    >
      {children}
      <TabsPrimitive.Indicator
        className={cn(
          styles.tabIndicator,
          variant === "underline"
            ? [styles.underlineIndicator, selectors.underlineIndicator]
            : [styles.pillIndicator, selectors.pillIndicator],
        )}
        data-slot="tab-indicator"
      />
    </TabsPrimitive.List>
  );
}

function TabsTab({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      className={cn(styles.tabsTrigger, selectors.tabsTrigger, className)}
      data-slot="tabs-trigger"
      {...props}
    />
  );
}

function TabsPanel({ xstyle, className, ...props }: TabsPrimitive.Panel.Props & StyleProps) {
  return (
    <TabsPrimitive.Panel
      className={cn(styles.tabsContent, xstyle, className)}
      data-slot="tabs-content"
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTab, TabsTab as TabsTrigger, TabsPanel, TabsPanel as TabsContent };

import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./breadcrumb.module.css";
import { cn } from "@/lib/utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { ChevronRight, MoreHorizontal } from "lucide-react";
import type * as React from "react";

const styles = stylex.create({
  breadcrumbList: {
    overflowWrap: "break-word",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: { default: "0.375rem", "@media (width >= 40rem)": "0.625rem" },
    color: "var(--muted-foreground)",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
  },
  breadcrumbItem: { display: "inline-flex", alignItems: "center", gap: "0.375rem" },
  link: {
    transitionProperty:
      "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    color: { default: null, "@media (hover: hover)": { default: null, ":hover": "var(--foreground)" } },
  },
  breadcrumbPage: { fontWeight: 400, color: "var(--foreground)" },
  breadcrumbSeparator: { opacity: 0.8 },
  icon16: { width: "1rem", height: "1rem" },
});

function Breadcrumb({ ...props }: React.ComponentProps<"nav">) {
  return <nav aria-label="breadcrumb" data-slot="breadcrumb" {...props} />;
}

function BreadcrumbList({ className, ...props }: React.ComponentProps<"ol">) {
  return <ol className={cn(styles.breadcrumbList, className)} data-slot="breadcrumb-list" {...props} />;
}

function BreadcrumbItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li className={cn(styles.breadcrumbItem, className)} data-slot="breadcrumb-item" {...props} />;
}

function BreadcrumbLink({ className, render, ...props }: useRender.ComponentProps<"a">) {
  const defaultProps = {
    className: cn(styles.link, className),
    "data-slot": "breadcrumb-link",
  };

  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(defaultProps, props),
    render,
  });
}

function BreadcrumbPage({ className, ...props }: React.ComponentProps<"span">) {
  return (
    // biome-ignore lint(a11y/useFocusableInteractive): known
    <span
      aria-current="page"
      aria-disabled="true"
      className={cn(styles.breadcrumbPage, className)}
      data-slot="breadcrumb-page"
      role="link"
      {...props}
    />
  );
}

function BreadcrumbSeparator({ children, className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      aria-hidden="true"
      className={cn(styles.breadcrumbSeparator, selectors.breadcrumbSeparator, className)}
      data-slot="breadcrumb-separator"
      role="presentation"
      {...props}
    >
      {children ?? <ChevronRight />}
    </li>
  );
}

function BreadcrumbEllipsis({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden="true"
      className={className}
      data-slot="breadcrumb-ellipsis"
      role="presentation"
      {...props}
    >
      <MoreHorizontal {...stylex.props(styles.icon16)} />
      <span {...stylex.props(shared.visuallyHidden)}>More</span>
    </span>
  );
}

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
};

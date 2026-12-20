import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import { cn, type StyleProps } from "@/lib/utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon } from "lucide-react";
import type * as React from "react";

import { type Button, buttonVariants } from "@/components/ui/button";

const styles = stylex.create({
  pagination: { marginInline: "auto", display: "flex", width: "100%", justifyContent: "center" },
  paginationContent: { display: "flex", flexDirection: "row", alignItems: "center", gap: "0.25rem" },
  pageLink: {
    aspectRatio: { default: null, "@media (width < 40rem)": "1 / 1" },
    padding: { default: null, "@media (width < 40rem)": "0" },
  },
  chevronLeftIcon: { marginInlineStart: { default: null, "@media (width >= 40rem)": "-0.25rem" } },
  pageLabel: { display: { default: null, "@media (width < 40rem)": "none" } },
  chevronRightIcon: { marginInlineEnd: { default: null, "@media (width >= 40rem)": "-0.25rem" } },
  paginationEllipsis: { display: "flex", minWidth: "1.75rem", justifyContent: "center" },
  moreHorizontalIcon: {
    width: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
  },
});

function Pagination({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      aria-label="pagination"
      className={cn(styles.pagination, className)}
      data-slot="pagination"
      {...props}
    />
  );
}

function PaginationContent({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul className={cn(styles.paginationContent, className)} data-slot="pagination-content" {...props} />
  );
}

function PaginationItem({ ...props }: React.ComponentProps<"li">) {
  return <li data-slot="pagination-item" {...props} />;
}

type PaginationLinkProps = {
  isActive?: boolean;
  size?: React.ComponentProps<typeof Button>["size"];
} & useRender.ComponentProps<"a">;

function PaginationLink({
  xstyle,
  className,
  isActive,
  size = "icon",
  render,
  ...props
}: PaginationLinkProps & StyleProps) {
  const defaultProps = {
    "aria-current": isActive ? ("page" as const) : undefined,
    className: render
      ? cn(xstyle, className)
      : cn(
          buttonVariants({
            size,
            variant: isActive ? "outline" : "ghost",
          }),
          xstyle,
          className,
        ),
    "data-active": isActive,
    "data-slot": "pagination-link",
  };

  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(defaultProps, props),
    render,
  });
}

function PaginationPrevious({ className, ...props }: React.ComponentProps<typeof PaginationLink>) {
  return (
    <PaginationLink
      aria-label="Go to previous page"
      xstyle={styles.pageLink}
      className={className}
      size="default"
      {...props}
    >
      <ChevronLeftIcon {...stylex.props(styles.chevronLeftIcon)} />
      <span {...stylex.props(styles.pageLabel)}>Previous</span>
    </PaginationLink>
  );
}

function PaginationNext({ className, ...props }: React.ComponentProps<typeof PaginationLink>) {
  return (
    <PaginationLink
      aria-label="Go to next page"
      xstyle={styles.pageLink}
      className={className}
      size="default"
      {...props}
    >
      <span {...stylex.props(styles.pageLabel)}>Next</span>
      <ChevronRightIcon {...stylex.props(styles.chevronRightIcon)} />
    </PaginationLink>
  );
}

function PaginationEllipsis({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      className={cn(styles.paginationEllipsis, className)}
      data-slot="pagination-ellipsis"
      {...props}
    >
      <MoreHorizontalIcon {...stylex.props(styles.moreHorizontalIcon)} />
      <span {...stylex.props(shared.visuallyHidden)}>More pages</span>
    </span>
  );
}

export {
  Pagination,
  PaginationContent,
  PaginationLink,
  PaginationItem,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
};

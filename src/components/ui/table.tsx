import * as stylex from "@stylexjs/stylex";
import { focusableScroll } from "@/lib/focusable-scroll";
import selectors from "./table.module.css";
import { cn, type StyleProps } from "@/lib/utils";
import type * as React from "react";

const styles = stylex.create({
  tableContainer: { position: "relative", width: "100%", overflowX: "auto" },
  table: {
    width: "100%",
    captionSide: "bottom",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
  },
  tableBody: { position: "relative" },
  tableFooter: {
    borderTopWidth: "1px",
    backgroundColor: "color-mix(in oklab, var(--muted) 50%, transparent)",
    fontWeight: 500,
  },
  tableRow: {
    borderBottomWidth: "1px",
    transitionProperty:
      "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
    backgroundColor: {
      default: null,
      "@media (hover: hover)": {
        default: null,
        ":hover": "color-mix(in oklab, var(--muted) 50%, transparent)",
      },
    },
  },
  tableHead: {
    height: "2.25rem",
    fontSize: "var(--text-caption)",
    whiteSpace: "nowrap",
    paddingInline: "0.75rem",
    textAlign: "left",
    verticalAlign: "middle",
    fontWeight: 600,
    color: "var(--muted-foreground)",
  },
  tableCell: { whiteSpace: "nowrap", padding: "0.5rem 0.75rem", verticalAlign: "middle" },
  tableCaption: {
    marginTop: "1rem",
    color: "var(--muted-foreground)",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
  },
});

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div ref={focusableScroll} {...stylex.props(styles.tableContainer)} data-slot="table-container">
      <table className={cn(styles.table, selectors.table, className)} data-slot="table" {...props} />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead className={cn(selectors.tableHeader, className)} data-slot="table-header" {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      className={cn(styles.tableBody, selectors.tableBody, className)}
      data-slot="table-body"
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      className={cn(styles.tableFooter, selectors.tableFooter, className)}
      data-slot="table-footer"
      {...props}
    />
  );
}

function TableRow({ xstyle, className, ...props }: React.ComponentProps<"tr"> & StyleProps) {
  return (
    <tr
      className={cn(styles.tableRow, selectors.tableRow, xstyle, className)}
      data-slot="table-row"
      {...props}
    />
  );
}

function TableHead({ xstyle, className, ...props }: React.ComponentProps<"th"> & StyleProps) {
  return (
    <th
      className={cn(styles.tableHead, selectors.tableHead, xstyle, className)}
      data-slot="table-head"
      {...props}
    />
  );
}

function TableCell({ xstyle, className, ...props }: React.ComponentProps<"td"> & StyleProps) {
  return (
    <td
      className={cn(styles.tableCell, selectors.tableCell, xstyle, className)}
      data-slot="table-cell"
      {...props}
    />
  );
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      className={cn(styles.tableCaption, selectors.tableCaption, className)}
      data-slot="table-caption"
      {...props}
    />
  );
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };

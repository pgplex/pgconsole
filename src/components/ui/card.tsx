import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./card.module.css";
import { cn, type StyleProps } from "@/lib/utils";
import type * as React from "react";

const styles = stylex.create({
  card: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: "1.5rem",
    borderRadius: "var(--radius-panel)",
    borderWidth: "1px",
    backgroundColor: "var(--card)",
    backgroundClip: "padding-box",
    paddingBlock: "1.5rem",
    color: "var(--card-foreground)",
    boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
  },
  cardHeader: {
    containerType: "inline-size",
    containerName: "card-header",
    display: "grid",
    gridAutoRows: "min-content",
    gridTemplateRows: "auto auto",
    alignItems: "flex-start",
    gap: "0.375rem",
    paddingInline: "1.5rem",
  },
  cardTitle: { fontWeight: 600, fontSize: "1.125rem", lineHeight: 1 },
  cardAction: {
    gridColumnStart: 2,
    gridRow: "span 2 / span 2",
    gridRowStart: 1,
    alignSelf: "flex-start",
    justifySelf: "flex-end",
  },
  cardContent: { paddingInline: "1.5rem" },
  cardFooter: { display: "flex", alignItems: "center", paddingInline: "1.5rem" },
});

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(styles.card, selectors.card, className)} data-slot="card" {...props} />;
}

function CardHeader({ xstyle, className, ...props }: React.ComponentProps<"div"> & StyleProps) {
  return (
    <div
      className={cn(styles.cardHeader, selectors.cardHeader, xstyle, className)}
      data-slot="card-header"
      {...props}
    />
  );
}

function CardTitle({ xstyle, className, ...props }: React.ComponentProps<"div"> & StyleProps) {
  return <div className={cn(styles.cardTitle, xstyle, className)} data-slot="card-title" {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(shared.description, className)} data-slot="card-description" {...props} />;
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(styles.cardAction, className)} data-slot="card-action" {...props} />;
}

function CardPanel({ xstyle, className, ...props }: React.ComponentProps<"div"> & StyleProps) {
  return (
    <div className={cn(styles.cardContent, xstyle, className)} data-slot="card-content" {...props} />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.cardFooter, selectors.cardFooter, className)}
      data-slot="card-footer"
      {...props}
    />
  );
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardPanel,
  CardPanel as CardContent,
};

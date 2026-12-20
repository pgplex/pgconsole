import * as stylex from "@stylexjs/stylex";
import { shared } from "@/components/ui/shared-styles";
import selectors from "./empty.module.css";
import { cn } from "@/lib/utils";
import { styleVariants, type VariantProps } from "@/lib/variants";

const styles = stylex.create({
  empty: {
    display: "flex",
    minWidth: "0",
    flex: "1 1 0%",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "1.5rem",
    textWrap: "balance",
    borderRadius: "0",
    borderStyle: "dashed",
    padding: { default: "1.5rem", "@media (width >= 48rem)": "3rem" },
    textAlign: "center",
  },
  emptyHeader: {
    display: "flex",
    maxWidth: "24rem",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
  },
  base: { display: "flex", flexShrink: 0, alignItems: "center", justifyContent: "center" },
  variantDefault: { backgroundColor: "transparent" },
  variantIcon: {
    position: "relative",
    display: "flex",
    width: "2.25rem",
    height: "2.25rem",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "0",
    borderWidth: "1px",
    backgroundColor: "var(--card)",
    color: "var(--foreground)",
    boxShadow: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
  },
  emptyMedia: { position: "relative", marginBottom: "1.5rem" },
  leftIcon: {
    translate: "-0.125rem 0",
    rotate: "calc(10deg * -1)",
    pointerEvents: "none",
    position: "absolute",
    bottom: "1px",
    transformOrigin: "0 100%",
    scale: "84%",
    boxShadow: "none",
  },
  rightIcon: {
    pointerEvents: "none",
    position: "absolute",
    bottom: "1px",
    transformOrigin: "100% 100%",
    translate: "0.125rem 0",
    rotate: "10deg",
    scale: "84%",
    boxShadow: "none",
  },
  emptyDescription: { color: "var(--muted-foreground)", fontSize: "0.875rem", lineHeight: 1.625 },
  emptyContent: {
    display: "flex",
    width: "100%",
    minWidth: "0",
    maxWidth: "24rem",
    flexDirection: "column",
    alignItems: "center",
    gap: "1rem",
    textWrap: "balance",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
  },
});

function Empty({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(styles.empty, className)} data-slot="empty" {...props} />;
}

function EmptyHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(styles.emptyHeader, className)} data-slot="empty-header" {...props} />;
}

const emptyMediaVariants = styleVariants([styles.base, selectors.base], {
  defaultVariants: {
    variant: "default",
  },
  variants: {
    variant: {
      default: styles.variantDefault,
      icon: [styles.variantIcon, selectors.variantIcon],
    },
  },
});

function EmptyMedia({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof emptyMediaVariants>) {
  return (
    <div
      className={cn(styles.emptyMedia, className)}
      data-slot="empty-media"
      data-variant={variant}
      {...props}
    >
      {variant === "icon" && (
        <>
          <div
            aria-hidden="true"
            className={cn(emptyMediaVariants({ variant }), className, styles.leftIcon)}
          />
          <div
            aria-hidden="true"
            className={cn(emptyMediaVariants({ variant }), className, styles.rightIcon)}
          />
        </>
      )}
      <div className={cn(emptyMediaVariants({ variant }), className)} {...props} />
    </div>
  );
}

function EmptyTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(shared.dialogTitle, className)} data-slot="empty-title" {...props} />;
}

function EmptyDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <div
      className={cn(styles.emptyDescription, selectors.emptyDescription, className)}
      data-slot="empty-description"
      {...props}
    />
  );
}

function EmptyContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(styles.emptyContent, className)} data-slot="empty-content" {...props} />;
}

export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia };

import * as stylex from "@stylexjs/stylex";
import selectors from "./skeleton.module.css";
import { cn } from "@/lib/utils";

const styles = stylex.create({
  skeleton: {
    animation: "skeleton 2s -1s infinite linear",
    borderRadius: "0",
    "--skeleton-highlight": "color-mix(in oklab, var(--color-white) 64%, transparent)",
    background:
      "linear-gradient(120deg,transparent 40%,var(--skeleton-highlight),transparent 60%) var(--muted) 0 0/200% 100% fixed",
  },
});

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(styles.skeleton, selectors.skeleton, className)}
      data-slot="skeleton"
      {...props}
    />
  );
}

export { Skeleton };

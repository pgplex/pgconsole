"use client";
import * as stylex from "@stylexjs/stylex";
import { cn } from "@/lib/utils";

import { Progress as ProgressPrimitive } from "@base-ui/react/progress";

const styles = stylex.create({
  progress: { display: "flex", width: "100%", flexDirection: "column", gap: "0.5rem" },
  progressLabel: { fontWeight: 500, fontSize: "0.875rem", lineHeight: "var(--line-height-sm)" },
  progressTrack: {
    display: "block",
    height: "0.375rem",
    width: "100%",
    overflow: "hidden",
    borderRadius: "9999px",
    backgroundColor: "var(--input)",
  },
  progressIndicator: {
    backgroundColor: "var(--primary)",
    transitionProperty: "all",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "500ms",
  },
  progressValue: {
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
    fontVariantNumeric: "tabular-nums",
  },
});

function Progress({ className, children, ...props }: ProgressPrimitive.Root.Props) {
  return (
    <ProgressPrimitive.Root className={cn(styles.progress, className)} data-slot="progress" {...props}>
      {children ? (
        children
      ) : (
        <ProgressTrack>
          <ProgressIndicator />
        </ProgressTrack>
      )}
    </ProgressPrimitive.Root>
  );
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
  return (
    <ProgressPrimitive.Label
      className={cn(styles.progressLabel, className)}
      data-slot="progress-label"
      {...props}
    />
  );
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      className={cn(styles.progressTrack, className)}
      data-slot="progress-track"
      {...props}
    />
  );
}

function ProgressIndicator({ className, ...props }: ProgressPrimitive.Indicator.Props) {
  return (
    <ProgressPrimitive.Indicator
      className={cn(styles.progressIndicator, className)}
      data-slot="progress-indicator"
      {...props}
    />
  );
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
  return (
    <ProgressPrimitive.Value
      className={cn(styles.progressValue, className)}
      data-slot="progress-value"
      {...props}
    />
  );
}

export { Progress, ProgressLabel, ProgressTrack, ProgressIndicator, ProgressValue };

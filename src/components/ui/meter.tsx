"use client";
import * as stylex from "@stylexjs/stylex";
import { cn } from "@/lib/utils";

import { Meter as MeterPrimitive } from "@base-ui/react/meter";

const styles = stylex.create({
  root: { display: "flex", width: "100%", flexDirection: "column", gap: "0.5rem" },
  meterLabel: { fontWeight: 500, fontSize: "0.875rem", lineHeight: "var(--line-height-sm)" },
  meterTrack: {
    display: "block",
    height: "0.5rem",
    width: "100%",
    overflow: "hidden",
    backgroundColor: "var(--input)",
  },
  meterIndicator: {
    backgroundColor: "var(--primary)",
    transitionProperty: "all",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "500ms",
  },
  meterValue: {
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
    fontVariantNumeric: "tabular-nums",
  },
});

function Meter({ className, children, ...props }: MeterPrimitive.Root.Props) {
  return (
    <MeterPrimitive.Root className={cn(styles.root, className)} {...props}>
      {children ? (
        children
      ) : (
        <MeterTrack>
          <MeterIndicator />
        </MeterTrack>
      )}
    </MeterPrimitive.Root>
  );
}

function MeterLabel({ className, ...props }: MeterPrimitive.Label.Props) {
  return (
    <MeterPrimitive.Label
      className={cn(styles.meterLabel, className)}
      data-slot="meter-label"
      {...props}
    />
  );
}

function MeterTrack({ className, ...props }: MeterPrimitive.Track.Props) {
  return (
    <MeterPrimitive.Track
      className={cn(styles.meterTrack, className)}
      data-slot="meter-track"
      {...props}
    />
  );
}

function MeterIndicator({ className, ...props }: MeterPrimitive.Indicator.Props) {
  return (
    <MeterPrimitive.Indicator
      className={cn(styles.meterIndicator, className)}
      data-slot="meter-indicator"
      {...props}
    />
  );
}

function MeterValue({ className, ...props }: MeterPrimitive.Value.Props) {
  return (
    <MeterPrimitive.Value
      className={cn(styles.meterValue, className)}
      data-slot="meter-value"
      {...props}
    />
  );
}

export { Meter, MeterLabel, MeterTrack, MeterIndicator, MeterValue };

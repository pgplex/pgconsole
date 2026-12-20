"use client";
import * as stylex from "@stylexjs/stylex";
import selectors from "./slider.module.css";
import { cn } from "@/lib/utils";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import * as React from "react";

const styles = stylex.create({
  sliderControl: { display: "flex", touchAction: "none", userSelect: "none" },
  sliderTrack: { position: "relative", flexGrow: 1, userSelect: "none" },
  sliderIndicator: { userSelect: "none", borderRadius: "9999px", backgroundColor: "var(--primary)" },
  sliderThumb: {
    display: "block",
    width: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
    height: { default: "1.25rem", "@media (width >= 40rem)": "1rem" },
    flexShrink: 0,
    userSelect: "none",
    borderRadius: "9999px",
    borderWidth: "1px",
    borderColor: "var(--input)",
    backgroundColor: "var(--color-white)",
    backgroundClip: "padding-box",
    boxShadow: {
      default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      ":focus-visible":
        "0 0 0 3px var(--focus-color, color-mix(in oklab, var(--ring) 24%, transparent))",
    },
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  sliderValue: {
    display: "flex",
    justifyContent: "flex-end",
    fontSize: "0.875rem",
    lineHeight: "var(--line-height-sm)",
  },
});

function Slider({
  className,
  children,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: SliderPrimitive.Root.Props) {
  const _values = React.useMemo(() => {
    if (value !== undefined) {
      return Array.isArray(value) ? value : [value];
    }
    if (defaultValue !== undefined) {
      return Array.isArray(defaultValue) ? defaultValue : [defaultValue];
    }
    return [min];
  }, [value, defaultValue, min]);

  return (
    <SliderPrimitive.Root
      className={selectors.childrenRoot}
      defaultValue={defaultValue}
      max={max}
      min={min}
      thumbAlignment="edge"
      value={value}
      {...props}
    >
      {children}
      <SliderPrimitive.Control
        className={cn(styles.sliderControl, selectors.sliderControl, className)}
        data-slot="slider-control"
      >
        <SliderPrimitive.Track
          className={cn(styles.sliderTrack, selectors.sliderTrack)}
          data-slot="slider-track"
        >
          <SliderPrimitive.Indicator
            className={cn(styles.sliderIndicator, selectors.sliderIndicator)}
            data-slot="slider-indicator"
          />
          {Array.from({ length: _values.length }, (_, index) => (
            <SliderPrimitive.Thumb
              className={cn(styles.sliderThumb, selectors.sliderThumb)}
              data-slot="slider-thumb"
              key={String(index)}
            />
          ))}
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

function SliderValue({ className, ...props }: SliderPrimitive.Value.Props) {
  return (
    <SliderPrimitive.Value
      className={cn(styles.sliderValue, className)}
      data-slot="slider-value"
      {...props}
    />
  );
}

export { Slider, SliderValue };

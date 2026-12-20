import * as stylex from "@stylexjs/stylex";
import selectors from "./group.module.css";
import { cn } from "@/lib/utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { styleVariants, type VariantProps } from "@/lib/variants";
import type * as React from "react";

import { Separator } from "@/components/ui/separator";

const styles = stylex.create({
  base: { display: "flex", width: "fit-content" },
  orientationVertical: { flexDirection: "column" },
  groupText: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    whiteSpace: "nowrap",
    borderRadius: "0",
    borderWidth: "1px",
    borderColor: "var(--border)",
    backgroundColor: "var(--muted)",
    backgroundClip: "padding-box",
    paddingInline: "calc(0.75rem - 1px)",
    color: "var(--muted-foreground)",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: 1.5, "@media (width >= 40rem)": "var(--line-height-sm)" },
    boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    outlineStyle: "none",
    transitionProperty: "box-shadow",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionDuration: "150ms",
  },
  separator: { pointerEvents: "none", position: "relative", zIndex: 20 },
});

const groupVariants = styleVariants([styles.base, selectors.base], {
  defaultVariants: {
    orientation: "horizontal",
  },
  variants: {
    orientation: {
      horizontal: selectors.orientationHorizontal,
      vertical: [styles.orientationVertical, selectors.orientationVertical],
    },
  },
});

function Group({
  className,
  orientation,
  children,
  ...props
}: {
  className?: string;
  orientation?: VariantProps<typeof groupVariants>["orientation"];
  children: React.ReactNode;
} & React.ComponentProps<"div">) {
  return (
    <div
      className={cn(groupVariants({ orientation }), className)}
      data-orientation={orientation}
      data-slot="group"
      role="group"
      {...props}
    >
      {children}
    </div>
  );
}

function GroupText({ className, render, ...props }: useRender.ComponentProps<"div">) {
  const defaultProps = {
    className: cn(styles.groupText, selectors.groupText, className),
    "data-slot": "group-text",
  };
  return useRender({
    defaultTagName: "div",
    props: mergeProps(defaultProps, props),
    render,
  });
}

function GroupSeparator({
  className,
  orientation = "vertical",
  ...props
}: {
  className?: string;
} & React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      xstyle={[styles.separator, selectors.separator]}
      className={className}
      orientation={orientation}
      {...props}
    />
  );
}

export {
  Group,
  Group as ButtonGroup,
  GroupText,
  GroupText as ButtonGroupText,
  GroupSeparator,
  GroupSeparator as ButtonGroupSeparator,
  groupVariants,
};

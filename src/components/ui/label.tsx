import * as stylex from "@stylexjs/stylex";
import { cn, type StyleProps } from "@/lib/utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

const styles = stylex.create({
  label: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    fontSize: { default: "1rem", "@media (width >= 40rem)": "0.875rem" },
    lineHeight: { default: "1.125rem", "@media (width >= 40rem)": "1rem" },
    fontWeight: 500,
  },
});

function Label({ xstyle, className, render, ...props }: useRender.ComponentProps<"label"> & StyleProps) {
  const defaultProps = {
    className: cn(styles.label, xstyle, className),
    "data-slot": "label",
  };

  return useRender({
    defaultTagName: "label",
    props: mergeProps<"label">(defaultProps, props),
    render,
  });
}

export { Label };

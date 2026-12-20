import * as stylex from "@stylexjs/stylex";
import selectors from "./separator.module.css";
import { cn, type StyleProps } from "@/lib/utils";
import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";

const styles = stylex.create({ separator: { flexShrink: 0, backgroundColor: "var(--border)" } });

function Separator({
  xstyle,
  className,
  orientation = "horizontal",
  ...props
}: SeparatorPrimitive.Props & StyleProps) {
  return (
    <SeparatorPrimitive
      className={cn(styles.separator, selectors.separator, xstyle, className)}
      data-slot="separator"
      orientation={orientation}
      {...props}
    />
  );
}

export { Separator };

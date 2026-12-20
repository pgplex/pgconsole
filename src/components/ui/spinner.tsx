import * as stylex from "@stylexjs/stylex";
import { cn } from "@/lib/utils";
import { Loader2Icon } from "lucide-react";

const styles = stylex.create({ spinning: { animation: "spin 1s linear infinite" } });

function Spinner({ className, ...props }: React.ComponentProps<typeof Loader2Icon>) {
  return (
    <Loader2Icon
      aria-label="Loading"
      className={cn(styles.spinning, className)}
      role="status"
      {...props}
    />
  );
}

export { Spinner };

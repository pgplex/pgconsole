"use client";
import * as stylex from "@stylexjs/stylex";
import { cn, type StyleProps } from "@/lib/utils";

import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";

const styles = stylex.create({
  avatar: {
    display: "inline-flex",
    width: "2rem",
    height: "2rem",
    flexShrink: 0,
    userSelect: "none",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: "9999px",
    backgroundColor: "var(--background)",
    verticalAlign: "middle",
    fontWeight: 500,
    fontSize: "0.75rem",
    lineHeight: "var(--line-height-xs)",
  },
  avatarImage: { width: "100%", height: "100%", objectFit: "cover" },
  avatarFallback: {
    display: "flex",
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "9999px",
    backgroundColor: "var(--muted)",
  },
});

function Avatar({ xstyle, className, ...props }: AvatarPrimitive.Root.Props & StyleProps) {
  return (
    <AvatarPrimitive.Root
      className={cn(styles.avatar, xstyle, className)}
      data-slot="avatar"
      {...props}
    />
  );
}

function AvatarImage({ className, ...props }: AvatarPrimitive.Image.Props) {
  return (
    <AvatarPrimitive.Image
      className={cn(styles.avatarImage, className)}
      data-slot="avatar-image"
      {...props}
    />
  );
}

function AvatarFallback({ xstyle, className, ...props }: AvatarPrimitive.Fallback.Props & StyleProps) {
  return (
    <AvatarPrimitive.Fallback
      className={cn(styles.avatarFallback, xstyle, className)}
      data-slot="avatar-fallback"
      {...props}
    />
  );
}

export { Avatar, AvatarImage, AvatarFallback };

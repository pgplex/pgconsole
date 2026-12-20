import * as stylex from '@stylexjs/stylex'
import { useState } from 'react';
import { Avatar, AvatarFallback } from './ui/avatar';

const styles = stylex.create({
  xs: { width: '1.5rem', height: '1.5rem', fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  sm: { width: '2rem', height: '2rem', fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  md: { width: '2.5rem', height: '2.5rem', fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)' },
  lg: { width: '3rem', height: '3rem', fontSize: '1rem', lineHeight: 1.5 },
  img: { width: '100%', height: '100%', objectFit: 'cover' },
  initialAvatarFallback: { backgroundColor: 'var(--color-gray-200)', color: 'var(--color-gray-600)' },
})

interface UserAvatarProps {
  user?: { name?: string | null; email?: string | null; avatar?: string | null } | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export default function UserAvatar({ user, size = 'md', className }: UserAvatarProps) {
  const [erroredUrl, setErroredUrl] = useState<string | null>(null);
  const avatarUrl = user?.avatar;
  const initial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();

  const sizeClasses = {
    xs: styles.xs,
    sm: styles.sm,
    md: styles.md,
    lg: styles.lg,
  };

  const showImage = avatarUrl && avatarUrl !== erroredUrl;

  return (
    <Avatar xstyle={sizeClasses[size]} className={className}>
      {showImage ? (
        <img
          src={avatarUrl}
          alt={user?.name || user?.email || 'User'}
          {...stylex.props(styles.img)}
          onError={() => setErroredUrl(avatarUrl)}
        />
      ) : (
        <AvatarFallback xstyle={styles.initialAvatarFallback}>
          {initial}
        </AvatarFallback>
      )}
    </Avatar>
  );
}

import * as stylex from '@stylexjs/stylex'
import { LogOut } from 'lucide-react'
import { signOut, type User } from '@/lib/auth-client'
import { Menu, MenuTrigger, MenuPopup, MenuItem } from './ui/menu'
import UserAvatar from './UserAvatar'

const styles = stylex.create({
  userMenuButton: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    borderRadius: '9999px',
    transitionProperty: 'opacity',
    transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
    transitionDuration: '150ms',
    opacity: { default: null, '@media (hover: hover)': { default: null, ':hover': 0.8 } },
    boxShadow: { default: null, ':focus-visible': '0 0 0 2px var(--ring)' },
  },
  menuPopup: { maxWidth: 'calc(100vw - 1rem)', overflowWrap: 'anywhere' },
  header: {
    paddingInline: '0.75rem',
    paddingBlock: '0.5rem',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
  nameBlock: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
    color: 'var(--color-gray-900)',
  },
  hint: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '0.25rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    color: 'var(--color-gray-500)',
  },
  text: { color: 'var(--color-blue-600)', fontWeight: 500 },
  actions: {
    paddingInline: '0.75rem',
    paddingBlock: '0.5rem',
    borderTopWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
  vBlock: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--color-gray-400)' },
})

interface ConsoleControlsProps {
  user: User | null
  isOwner: boolean
}

async function handleSignOut() {
  await signOut()
  window.location.href = '/signin'
}

export function ConsoleControls({ user, isOwner }: ConsoleControlsProps) {
  if (!user || user.email === 'guest') return null

  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            {...stylex.props(styles.userMenuButton)}
            aria-label="User menu"
          >
            <UserAvatar user={user} size="sm" />
          </button>
        }
      />
      <MenuPopup align="end" xstyle={styles.menuPopup}>
        <div {...stylex.props(styles.header)}>
          <div {...stylex.props(styles.nameBlock)}>{user.name}</div>
          <div {...stylex.props(styles.hint)}>
            {user.name !== user.email && <span>{user.email}</span>}
            {isOwner && <span {...stylex.props(styles.text)}>(Owner)</span>}
          </div>
        </div>
        <MenuItem onClick={handleSignOut}>
          <LogOut size={14} />
          Sign Out
        </MenuItem>
        <div {...stylex.props(styles.actions)}>
          <div {...stylex.props(styles.vBlock)}>
            v{__APP_VERSION__} ({__GIT_COMMIT__}) &middot; {new Date(__BUILD_DATE__).toLocaleDateString()}
          </div>
        </div>
      </MenuPopup>
    </Menu>
  )
}

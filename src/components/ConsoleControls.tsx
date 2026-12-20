import * as stylex from '@stylexjs/stylex'
import { Link, useLocation } from 'react-router-dom'
import { CircleHelp, History, LogOut } from 'lucide-react'
import { signOut, type User } from '@/lib/auth-client'
import { Menu, MenuTrigger, MenuPopup, MenuItem } from './ui/menu'
import { Popover, PopoverTrigger, PopoverPopup } from './ui/popover'
import { Tooltip, TooltipTrigger, TooltipContent } from './ui/tooltip'
import UserAvatar from './UserAvatar'

const styles = stylex.create({
  footer: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    gap: 'clamp(0px, 100cqi - 12rem, 0.25rem)',
    borderTopWidth: '1px',
    paddingBlock: { default: '0.5rem', '@media (pointer: coarse)': '0.125rem' },
    paddingInlineStart: '0.75rem',
    paddingInlineEnd: '0.5rem',
  },
  version: {
    marginInlineEnd: 'auto',
    flexShrink: 0,
    maxWidth: 'calc(100% - 6rem)',
    color: 'var(--muted-foreground)',
    fontSize: '0.75rem',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
  },
  controlSize: {
    width: { default: '2rem', '@media (pointer: coarse)': '2.75rem' },
    height: { default: '2rem', '@media (pointer: coarse)': '2.75rem' },
  },
  iconLink: {
    display: 'grid',
    placeItems: 'center',
    borderRadius: 'var(--radius)',
    color: 'var(--muted-foreground)',
    backgroundColor: { default: null, '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' } },
  },
  userMenuButton: {
    justifyContent: 'center',
    display: 'flex',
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
  owner: { color: 'var(--foreground)', fontWeight: 500 },
  actions: {
    paddingInline: '0.75rem',
    paddingBlock: '0.5rem',
    borderTopWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
  vBlock: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--muted-foreground)' },
})

interface ConsoleControlsProps {
  user: User | null
  isOwner: boolean
  inSidebar: boolean
  auditUrl?: string
}

async function handleSignOut() {
  await signOut()
  window.location.href = '/signin'
}

export function ConsoleControls({ user, isOwner, inSidebar, auditUrl }: ConsoleControlsProps) {
  const location = useLocation()
  const side = inSidebar ? 'top' : 'bottom'
  const profile = (
    <button {...stylex.props(styles.userMenuButton, styles.controlSize)} aria-label="User menu">
      <UserAvatar user={user ?? { name: 'Guest' }} size={inSidebar ? 'xs' : 'sm'} />
    </button>
  )
  const build = (
    <div {...stylex.props(styles.vBlock)}>
      v{__APP_VERSION__} ({__GIT_COMMIT__}) &middot; {new Date(__BUILD_DATE__).toLocaleDateString()}
    </div>
  )
  const controls = (
    <>
      {auditUrl && (
        <Tooltip>
          <TooltipTrigger render={
            <Link
              to={auditUrl}
              state={{ editorUrl: `/${location.search}` }}
              aria-label="Audit log"
              {...stylex.props(styles.iconLink, styles.controlSize)}
            >
              <History size={18} />
            </Link>
          } />
          <TooltipContent side={side}>Audit log</TooltipContent>
        </Tooltip>
      )}
      <Tooltip>
        <TooltipTrigger render={
          <a href="https://www.pgconsole.com/docs" target="_blank" rel="noopener noreferrer" aria-label="Documentation" {...stylex.props(styles.iconLink, styles.controlSize)}>
            <CircleHelp size={19} />
          </a>
        } />
        <TooltipContent side={side}>Documentation</TooltipContent>
      </Tooltip>
      {!user || user.email === 'guest' ? (
        <Popover>
          <PopoverTrigger render={profile} />
          <PopoverPopup side={side} align="end" aria-label="Guest profile">
            <div {...stylex.props(styles.nameBlock)}>Guest</div>
            <div {...stylex.props(styles.hint)}>Authentication is disabled</div>
            {build}
          </PopoverPopup>
        </Popover>
      ) : (
        <Menu>
          <MenuTrigger render={profile} />
          <MenuPopup side={side} align="end" xstyle={styles.menuPopup}>
            <div {...stylex.props(styles.header)}>
              <div {...stylex.props(styles.nameBlock)}>{user.name}</div>
              <div {...stylex.props(styles.hint)}>
                {user.name !== user.email && <span>{user.email}</span>}
                {isOwner && <span {...stylex.props(styles.owner)}>(Owner)</span>}
              </div>
            </div>
            <MenuItem onClick={handleSignOut}>
              <LogOut size={14} />
              Sign Out
            </MenuItem>
            <div {...stylex.props(styles.actions)}>{build}</div>
          </MenuPopup>
        </Menu>
      )}
    </>
  )

  if (!inSidebar) return controls

  return (
    <footer {...stylex.props(styles.footer)}>
      <span {...stylex.props(styles.version)} title={`v${__APP_VERSION__} · Git commit ${__GIT_COMMIT__}`}>
        v{__APP_VERSION__}
      </span>
      {controls}
    </footer>
  )
}

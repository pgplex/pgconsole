import * as stylex from '@stylexjs/stylex'
import { cn } from '@/lib/utils'
import { useNavigate } from 'react-router-dom'
import { History, LogOut } from 'lucide-react'
import { signOut, type User } from '@/lib/auth-client'
import { buildEditorSearchParams, type EditorUrlParams } from '@/lib/url'
import type { BrandingConfig } from '@/hooks/useSetting'
import { Menu, MenuTrigger, MenuPopup, MenuItem } from './ui/menu'
import { Button } from './ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from './ui/tooltip'
import UserAvatar from './UserAvatar'
import logoFull from '@/assets/logo-light-full.svg'
import logoIcon from '@/assets/logo-light-icon.svg'

const styles = stylex.create({
  logoLink: {
    minWidth: '0',
    maxWidth: '8rem',
    borderRadius: '0',
    opacity: { default: null, '@media (hover: hover)': { default: null, ':hover': 0.8 } },
    boxShadow: { default: null, ':focus-visible': '0 0 0 2px var(--ring)' },
  },
  headerLogo: { maxWidth: { default: '8rem', '@media (width < 40rem)': '2.5rem' } },
  logo: { height: '1.875rem', maxWidth: '100%', objectFit: 'contain', objectPosition: 'left' },
  icon16: { width: '1rem', height: '1rem' },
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
  branding?: BrandingConfig
  inSidebar: boolean
  auditTarget?: EditorUrlParams
}

async function handleSignOut() {
  await signOut()
  window.location.href = '/signin'
}

export function ConsoleControls({ user, isOwner, branding, inSidebar, auditTarget }: ConsoleControlsProps) {
  const navigate = useNavigate()
  const side = inSidebar ? 'top' : 'bottom'
  const customLogo = branding?.logo
  const openAuditLog = auditTarget
    ? () => navigate(`/audit-log?${buildEditorSearchParams(auditTarget)}`)
    : undefined

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <a
              href={customLogo ? branding.logo_link || '/' : 'https://www.pgconsole.com/docs'}
              target={customLogo ? undefined : '_blank'}
              rel={customLogo ? undefined : 'noopener noreferrer'}
              aria-label={customLogo ? 'Logo' : 'Documentation'}
              className={cn(styles.logoLink, inSidebar ? undefined : styles.headerLogo)}
            >
              <picture>
                {!inSidebar && !customLogo && <source media="(max-width: 639px)" srcSet={logoIcon} />}
                <img
                  src={customLogo || logoFull}
                  alt={customLogo ? 'Logo' : 'pgconsole'}
                  {...stylex.props(styles.logo)}
                />
              </picture>
            </a>
          }
        />
        <TooltipContent side={side}>
          {!customLogo && 'Documentation · '}v{__APP_VERSION__} · Git commit {__GIT_COMMIT__}
        </TooltipContent>
      </Tooltip>
      {user?.email === 'guest' && openAuditLog && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Audit Log"
                onClick={openAuditLog}
              >
                <History {...stylex.props(styles.icon16)} />
              </Button>
            }
          />
          <TooltipContent side={side}>
            Audit Log
          </TooltipContent>
        </Tooltip>
      )}
      {user && user.email !== 'guest' && (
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
          <MenuPopup align="end" side={side} xstyle={styles.menuPopup}>
            <div {...stylex.props(styles.header)}>
              <div {...stylex.props(styles.nameBlock)}>{user.name}</div>
              <div {...stylex.props(styles.hint)}>
                {user.name !== user.email && <span>{user.email}</span>}
                {isOwner && <span {...stylex.props(styles.text)}>(Owner)</span>}
              </div>
            </div>
            {openAuditLog && (
              <MenuItem onClick={openAuditLog}>
                <History size={14} />
                Audit Log
              </MenuItem>
            )}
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
      )}
    </>
  )
}

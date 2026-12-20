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
              className={`min-w-0 max-w-32 rounded hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring ${inSidebar ? '' : 'max-sm:max-w-10'}`}
            >
              <picture>
                {!inSidebar && !customLogo && <source media="(max-width: 639px)" srcSet={logoIcon} />}
                <img
                  src={customLogo || logoFull}
                  alt={customLogo ? 'Logo' : 'pgconsole'}
                  className="h-7.5 max-w-full object-contain object-left"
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
                <History className="size-4" />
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
                className="flex shrink-0 items-center rounded-full hover:opacity-80 transition-opacity focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="User menu"
              >
                <UserAvatar user={user} size="sm" />
              </button>
            }
          />
          <MenuPopup align="end" side={side} className="max-w-[calc(100vw-1rem)] wrap-anywhere">
            <div className="px-3 py-2 border-b border-gray-200">
              <div className="text-sm font-medium text-gray-900">{user.name}</div>
              <div className="flex flex-wrap gap-x-1 text-xs text-gray-500">
                {user.name !== user.email && <span>{user.email}</span>}
                {isOwner && <span className="text-blue-600 font-medium">(Owner)</span>}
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
            <div className="px-3 py-2 border-t border-gray-200">
              <div className="text-xs text-gray-400">
                v{__APP_VERSION__} ({__GIT_COMMIT__}) &middot; {new Date(__BUILD_DATE__).toLocaleDateString()}
              </div>
            </div>
          </MenuPopup>
        </Menu>
      )}
    </>
  )
}

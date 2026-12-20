import * as stylex from '@stylexjs/stylex'
import selectors from './tab-bar.module.css'
import { cn, type StyleProps } from '@/lib/utils'
import { useRef, useCallback } from 'react'

const styles = stylex.create({
  tabs: { display: 'flex', alignItems: 'center', minWidth: '0', overflowX: 'auto' },
  tab: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    height: '1.75rem',
    paddingInline: '0.5rem',
    cursor: 'pointer',
    fontSize: 'var(--text-caption)',
    lineHeight: 'var(--line-height-xs)',
    flexShrink: 0,
  },
  active: { fontWeight: 550, color: 'var(--color-gray-900)' },
  inactive: {
    color: {
      default: 'var(--color-gray-500)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-700)' },
    },
  },
  indicator: {
    position: 'absolute',
    bottom: '0',
    left: '0.25rem',
    right: '0.25rem',
    height: '0.125rem',
    backgroundColor: 'var(--muted-foreground)',
    borderRadius: '9999px',
  },
})

export interface TabBarItem {
  id: string
  label: string
  xstyle?: stylex.StaticStyles
}

interface TabBarProps {
  tabs: TabBarItem[]
  activeTabId: string | null
  onTabSelect: (id: string) => void
  className?: string
}

export function TabBar({ tabs, activeTabId, onTabSelect, xstyle, className }: TabBarProps & StyleProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollContainerRef.current) {
      e.preventDefault()
      scrollContainerRef.current.scrollLeft += e.deltaY
    }
  }, [])

  return (
    <div
      ref={scrollContainerRef}
      className={cn(styles.tabs, selectors.tabs, xstyle, className)}
      onWheel={handleWheel}
    >
      {tabs.map((tab) => (
        <button
          type="button"
          aria-pressed={activeTabId === tab.id}
          key={tab.id}
          className={cn(styles.tab, activeTabId === tab.id ? styles.active : styles.inactive, tab.xstyle)}
          onClick={() => onTabSelect(tab.id)}
        >
          {tab.label}
          {activeTabId === tab.id && (
            <div {...stylex.props(styles.indicator)} />
          )}
        </button>
      ))}
    </div>
  )
}

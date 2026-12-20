import * as stylex from '@stylexjs/stylex'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, Database } from 'lucide-react'
import { Combobox, ComboboxTrigger, ComboboxPopup, ComboboxInput, ComboboxEmpty, ComboboxList, ComboboxItem } from '../ui/combobox'
import { buildEditorUrl } from '@/lib/url'
import type { DatabaseTarget } from '@/lib/database-target'

const styles = stylex.create({
  trigger: {
    display: 'flex',
    height: '1.75rem',
    width: '100%',
    alignItems: 'center',
    gap: '0.5rem',
    borderRadius: 'var(--radius)',
    borderWidth: '1px',
    backgroundColor: {
      default: 'var(--background)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--accent)' },
    },
    paddingInline: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    boxShadow: { default: null, ':focus-visible': '0 0 0 2px var(--ring)' },
  },
  database: { width: '0.875rem', height: '0.875rem', flexShrink: 0, color: 'var(--muted-foreground)' },
  label: {
    flex: '1 1 0%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textAlign: 'left',
  },
  search: { padding: '0.25rem' },
  comboboxItem: { wordBreak: 'break-all' },
  nameText: { whiteSpace: 'pre-wrap' },
})

export function DatabaseSelector({ target, databases }: { target: DatabaseTarget; databases: string[] }) {
  const navigate = useNavigate()
  const value = databases.includes(target.database) ? target.database : null

  return (
    <Combobox
      items={databases}
      value={value}
      onValueChange={(database) => {
        if (database && database !== value) navigate(buildEditorUrl({ connectionId: target.connectionId, database }))
      }}
    >
      <ComboboxTrigger
        aria-label="Select database"
        {...stylex.props(styles.trigger)}
      >
        <Database {...stylex.props(styles.database)} />
        <span {...stylex.props(styles.label)}>{value ?? 'Select database'}</span>
        <ChevronDown {...stylex.props(styles.database)} />
      </ComboboxTrigger>
      <ComboboxPopup>
        <div {...stylex.props(styles.search)}>
          <ComboboxInput size="sm" showTrigger={false} placeholder="Search databases" aria-label="Search databases" />
        </div>
        <ComboboxEmpty>No matching databases</ComboboxEmpty>
        <ComboboxList>
          {(name: string) => (
            <ComboboxItem key={name} value={name} xstyle={styles.comboboxItem}>
              <span {...stylex.props(styles.nameText)}>{name}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  )
}

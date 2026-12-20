import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './FunctionSchemaContent.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useState } from 'react'
import { Pencil, Clipboard, Check, Sparkles } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useFunctionInfo, useFunctionDependencies, useExecuteSQL, queryKeys } from '../../../hooks/useQuery'
import { useConnectionPermissions } from '../../../hooks/usePermissions'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { ScrollArea } from '../../ui/scroll-area'
import { Tooltip, TooltipTrigger, TooltipPopup } from '../../ui/tooltip'
import { FunctionArgumentList } from '../FunctionArgumentForm'
import { EditDefinitionModal } from '../EditDefinitionModal'
import { parseFunctionArguments } from '@/lib/sql/parse-function-args'
import { InfoItem, getKindLabel, SQLDefinition } from './shared'
import { aiClient } from '@/lib/connect-client'
import type { ObjectType } from '../ObjectTree'

const styles = stylex.create({
  scrollArea: { height: '100%' },
  content: { padding: '1rem' },
  hint: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-500)' },
  wideField: { padding: '1rem' },
  row: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' },
  nameH1: { fontSize: '1.125rem', lineHeight: 'var(--line-height-lg)', fontWeight: 600 },
  argumentsH2: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
    color: 'var(--color-gray-700)',
    marginBottom: '0.5rem',
  },
  row2: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: '0.75rem',
    rowGap: '0.25rem',
  },
  row3: { display: 'inline-flex', alignItems: 'center', gap: '0.25rem' },
  caption: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  displayNameButton: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: {
      default: 'var(--color-blue-600)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-blue-800)' },
    },
    textDecorationLine: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'underline' },
    },
  },
  row4: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' },
  compactRow: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  definitionH2: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
    color: 'var(--color-gray-700)',
  },
  check: { width: '0.875rem', height: '0.875rem', color: 'var(--color-green-600)' },
  clipboard: { width: '0.875rem', height: '0.875rem', color: 'var(--color-gray-500)' },
  sparkles: { width: '0.875rem', height: '0.875rem', marginRight: '0.25rem' },
  commentH2: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 500,
    color: 'var(--color-gray-700)',
    marginBottom: '0.25rem',
  },
  commentBlock: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-600)' },
})

interface FunctionSchemaContentProps {
  target: DatabaseTarget
  schema: string
  name: string
  objectType: 'function' | 'procedure'
  arguments?: string
  onViewSchema?: (schema: string, objectName: string, objectType: ObjectType, args?: string) => void
  onExplainWithAI?: (sql: string) => void
}

export function FunctionSchemaContent({
  target,
  schema,
  name,
  objectType,
  arguments: args,
  onViewSchema,
  onExplainWithAI,
}: FunctionSchemaContentProps) {
  const queryClient = useQueryClient()
  const { data: functionInfo, isLoading } = useFunctionInfo(target, schema, name, args)
  const { data: dependencies } = useFunctionDependencies(target, schema, name, args)
  const { hasDdl } = useConnectionPermissions(target.connectionId)
  const executeSQL = useExecuteSQL()
  const [showEditModal, setShowEditModal] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const { data: providersData } = useQuery({
    queryKey: ['ai', 'providers'],
    queryFn: () => aiClient.listAIProviders({}),
  })
  const hasAIProvider = (providersData?.providers?.length ?? 0) > 0

  const handleCopyDefinition = async () => {
    if (!functionInfo?.definition) return
    await navigator.clipboard.writeText(functionInfo.definition)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const parsedArgs = functionInfo?.arguments
    ? parseFunctionArguments(functionInfo.arguments)
    : []

  const handleApplyChanges = async (sql: string) => {
    setApplyError(null)
    try {
      const result = await executeSQL.mutateAsync({ target, sql })
      if (result.error) {
        setApplyError(result.error)
        return
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.functionInfo(target, schema, name, args) })
      setShowEditModal(false)
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Failed to apply changes')
    }
  }

  if (isLoading) {
    return (
      <ScrollArea xstyle={styles.scrollArea}>
        <div {...stylex.props(styles.content)}>
          <div {...stylex.props(styles.hint)}>Loading...</div>
        </div>
      </ScrollArea>
    )
  }

  return (
    <ScrollArea xstyle={styles.scrollArea}>
      <div className={cn(styles.wideField, selectors.wideField)}>
        <div {...stylex.props(styles.row)}>
          <h1 {...stylex.props(styles.nameH1)}>{name}</h1>
          <Badge variant="secondary">{schema}</Badge>
          <Badge variant="muted">{getKindLabel(objectType)}</Badge>
        </div>

        {functionInfo && (
          <section {...stylex.props(shared.schemaDetails)}>
            <InfoItem label="Owner" value={functionInfo.owner} />
            <InfoItem label="Language" value={functionInfo.language} />
            {functionInfo.returnType && (
              <InfoItem label="Returns" value={functionInfo.returnType} />
            )}
            <InfoItem label="Volatility" value={functionInfo.volatility} />
          </section>
        )}

        {functionInfo && (
          <section>
            <h2 {...stylex.props(styles.argumentsH2)}>Arguments</h2>
            <FunctionArgumentList arguments={parsedArgs} />
          </section>
        )}

        {dependencies && dependencies.length > 0 && (
          <section>
            <h2 {...stylex.props(styles.argumentsH2)}>Dependencies</h2>
            <div {...stylex.props(styles.row2)}>
              {dependencies.map((dep, idx) => {
                const displayName = dep.arguments
                  ? `${dep.schema}.${dep.name}(${dep.arguments})`
                  : `${dep.schema}.${dep.name}`
                return (
                  <span key={idx} {...stylex.props(styles.row3)}>
                    <Badge variant="outline" xstyle={styles.caption}>
                      {dep.type.replace('_', ' ')}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => onViewSchema?.(dep.schema, dep.name, dep.type as ObjectType, dep.arguments || undefined)}
                      {...stylex.props(styles.displayNameButton)}
                    >
                      {displayName}
                    </button>
                  </span>
                )
              })}
            </div>
          </section>
        )}

        {functionInfo?.definition && (
          <section>
            <div {...stylex.props(styles.row4)}>
              <div {...stylex.props(styles.compactRow)}>
                <h2 {...stylex.props(styles.definitionH2)}>Definition</h2>
                <Button variant="ghost" size="xs" onClick={handleCopyDefinition}>
                  {copied ? (
                    <Check {...stylex.props(styles.check)} />
                  ) : (
                    <Clipboard {...stylex.props(styles.clipboard)} />
                  )}
                </Button>
              </div>
              <div {...stylex.props(styles.compactRow)}>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={!hasAIProvider}
                        onClick={() => onExplainWithAI?.(functionInfo.definition)}
                      />
                    }
                  >
                    <Sparkles {...stylex.props(styles.sparkles)} />
                    Explain
                  </TooltipTrigger>
                  {!hasAIProvider && (
                    <TooltipPopup side="bottom">
                      Configure an AI provider in pgconsole.toml to enable this feature
                    </TooltipPopup>
                  )}
                </Tooltip>
                {hasDdl && (
                  <Button variant="outline" size="xs" onClick={() => setShowEditModal(true)}>
                    <Pencil {...stylex.props(styles.sparkles)} />
                    Edit
                  </Button>
                )}
              </div>
            </div>
            <SQLDefinition sql={functionInfo.definition} />
          </section>
        )}

        {functionInfo?.comment && (
          <section>
            <h2 {...stylex.props(styles.commentH2)}>Comment</h2>
            <div {...stylex.props(styles.commentBlock)}>{functionInfo.comment}</div>
          </section>
        )}
      </div>

      <EditDefinitionModal
        open={showEditModal}
        onClose={() => {
          setShowEditModal(false)
          setApplyError(null)
        }}
        onApply={handleApplyChanges}
        original={functionInfo?.definition ?? ''}
        objectType={objectType}
        isApplying={executeSQL.isPending}
        applyError={applyError}
      />
    </ScrollArea>
  )
}

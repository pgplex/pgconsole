import * as stylex from '@stylexjs/stylex'
import selectors from './Chat.module.css'
import { cn } from '@/lib/utils'
import { getAISettings, saveAISettings, type SchemaMode } from '@/lib/ai/settings'
import type { DatabaseTarget } from '@/lib/database-target'
import { useSchemas } from '@/hooks/useQuery'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Clipboard, Check, Sparkles, ChevronDown, Database, ArrowLeftToLine, Play, Eraser, Send } from 'lucide-react'
import { Button } from '../ui/button'
import { ScrollArea } from '../ui/scroll-area'
import { Menu, MenuTrigger, MenuPopup, MenuItem } from '../ui/menu'
import { Sheet, SheetTrigger, SheetBackdrop, SheetPopup, SheetTitle, SheetHeader, SheetPanel } from '../ui/sheet'
import { RadioGroup, RadioGroupItem } from '../ui/radio-group'
import { Checkbox } from '../ui/checkbox'
import { Tooltip, TooltipTrigger, TooltipPopup } from '../ui/tooltip'
import { aiClient } from '@/lib/connect-client'
import { tokenize, parseSql } from '@/lib/sql'
import { SYNTAX_CORRECTION } from '@/lib/ai/prompts'
import ReactMarkdown from 'react-markdown'

const styles = stylex.create({
  column: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    padding: '1.5rem',
    textAlign: 'center',
  },
  sparkles: { width: '1.75rem', height: '1.75rem', color: 'var(--primary)', marginBottom: '0.75rem' },
  heading: {
    fontSize: 'var(--text-ui)',
    fontWeight: 600,
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-600)',
    marginBottom: '0.5rem',
  },
  text: { fontSize: 'var(--text-caption)', lineHeight: 1.5, color: 'var(--muted-foreground)' },
  providerLink: {
    color: 'var(--primary)',
    textDecorationLine: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'underline' },
    },
  },
  column2: { display: 'flex', flexDirection: 'column', height: '100%' },
  header: {
    paddingInline: '0.75rem',
    paddingTop: '0.75rem',
    paddingBottom: '0.375rem',
    borderBottomWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
  textarea: {
    width: '100%',
    resize: 'none',
    borderRadius: 'var(--radius)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    paddingInline: '0.75rem',
    paddingTop: '0.625rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    outlineColor: 'var(--ring)',
  },
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  button: {
    gap: '0.375rem',
    fontWeight: 400,
    color: {
      default: 'var(--color-gray-600)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-900)' },
    },
    paddingInline: '0.5rem',
    paddingBlock: '0.25rem',
    height: 'auto',
  },
  icon12: { width: '0.75rem', height: '0.75rem' },
  caption: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)' },
  sheetPopup: { width: 'min(24rem, 100vw)' },
  selectWhichSchemasToP: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-600)',
    marginBottom: '0.75rem',
  },
  label: { display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer' },
  fill: { flex: '1 1 0%' },
  currentSchemaBlock: { fontWeight: 500, fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)' },
  hint: { fontSize: '0.75rem', lineHeight: 'var(--line-height-xs)', color: 'var(--color-gray-500)' },
  schemaOptions: { paddingTop: '0.5rem', borderTopWidth: '1px' },
  text2: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', fontWeight: 500 },
  label2: { display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' },
  small: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)' },
  aligned: { display: 'flex', alignItems: 'center' },
  button2: {
    gap: '0.25rem',
    fontWeight: 400,
    color: {
      default: 'var(--color-gray-600)',
      '@media (hover: hover)': { default: null, ':hover': 'var(--color-gray-900)' },
    },
  },
  chevronDown: { width: '0.75rem', height: '0.75rem', opacity: 0.5 },
  button3: { paddingInline: '0.5rem' },
  icon14: { width: '0.875rem', height: '0.875rem' },
  messages: { padding: '0.75rem' },
  typingIndicator: { display: 'flex', gap: '0.25rem', paddingInline: '0.75rem', paddingBlock: '0.5rem' },
  firstDot: {
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '9999px',
    backgroundColor: 'var(--color-gray-400)',
    animation: 'bounce 1s infinite',
  },
  secondDot: {
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '9999px',
    backgroundColor: 'var(--color-gray-400)',
    animation: 'bounce 1s infinite',
    animationDelay: '0.1s',
  },
  thirdDot: {
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '9999px',
    backgroundColor: 'var(--color-gray-400)',
    animation: 'bounce 1s infinite',
    animationDelay: '0.2s',
  },
  childrenH2: {
    fontSize: '1rem',
    lineHeight: 1.5,
    fontWeight: 600,
    marginTop: '0.5rem',
    marginBottom: '0.25rem',
    color: 'var(--color-gray-900)',
  },
  childrenH3: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 600,
    marginTop: '0.5rem',
    marginBottom: '0.25rem',
    color: 'var(--color-gray-900)',
  },
  childrenP: {
    marginBottom: { default: '0.375rem', ':last-child': '0' },
    lineHeight: 1.625,
    color: 'var(--color-gray-700)',
  },
  childrenUl: {
    listStyleType: 'disc',
    listStylePosition: 'inside',
    marginBottom: '0.375rem',
    color: 'var(--color-gray-700)',
  },
  childrenOl: {
    listStyleType: 'decimal',
    listStylePosition: 'inside',
    marginBottom: '0.375rem',
    color: 'var(--color-gray-700)',
  },
  childrenLi: { lineHeight: 1.625 },
  childrenStrong: { fontWeight: 600, color: 'var(--color-gray-900)' },
  childrenA: {
    color: 'var(--color-blue-600)',
    textDecorationLine: {
      default: null,
      '@media (hover: hover)': { default: null, ':hover': 'underline' },
    },
  },
  pre: {
    backgroundColor: 'var(--color-white)',
    borderRadius: 'var(--radius)',
    padding: '0.375rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    fontFamily: 'var(--font-mono)',
    overflowX: 'auto',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    marginBlock: '0.375rem',
  },
  childrenCode: {
    backgroundColor: 'var(--color-white)',
    borderRadius: 'var(--radius)',
    paddingInline: '0.25rem',
    paddingBlock: '0.125rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    fontFamily: 'var(--font-mono)',
    color: 'var(--color-gray-800)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
  },
  column3: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' },
  autoText: {
    fontSize: '10px',
    color: 'var(--color-gray-400)',
    paddingInline: '0.375rem',
    paddingBlock: '0.125rem',
    backgroundColor: 'var(--color-gray-100)',
    borderRadius: '9999px',
  },
  text3: {
    maxWidth: '85%',
    borderRadius: 'var(--radius)',
    backgroundColor: 'color-mix(in oklab, var(--primary) 10%, transparent)',
    borderWidth: '1px',
    borderColor: 'color-mix(in oklab, var(--primary) 20%, transparent)',
    paddingInline: '0.75rem',
    paddingBlock: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
  },
  errorBlock: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-red-600)',
    backgroundColor: 'var(--color-red-50)',
    borderRadius: 'var(--radius)',
    padding: '0.5rem',
  },
  text4: {
    maxWidth: '85%',
    borderRadius: 'var(--radius)',
    backgroundColor: 'var(--color-gray-50)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    paddingInline: '0.75rem',
    paddingBlock: '0.5rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
  },
  contentBlock: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-gray-700)' },
  surface4: {
    position: 'relative',
    borderRadius: 'var(--radius)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    overflow: 'hidden',
    backgroundColor: 'var(--color-gray-50)',
  },
  surface5: {
    position: 'absolute',
    top: '0.5rem',
    right: '0.5rem',
    display: 'flex',
    gap: '0.25rem',
    backgroundColor: 'color-mix(in oklab, var(--color-white) 90%, transparent)',
    backdropFilter: 'blur(8px)',
    borderRadius: 'var(--radius)',
    borderWidth: '1px',
    borderColor: 'var(--color-gray-200)',
    padding: '0.25rem',
  },
  check: { width: '0.75rem', height: '0.75rem', color: 'var(--color-green-600)' },
  pre2: {
    padding: '0.75rem',
    paddingRight: '6rem',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    overflowX: 'auto',
  },
})

const emptySchemas: string[] = []

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  sql?: string
  error?: string
  isExplanation?: boolean // True if this is an explanation, not SQL generation
  auto?: boolean // True for auto-generated correction messages
}

interface ChatProps {
  target: DatabaseTarget
  onInsertSQL: (sql: string) => void
  onRunSQL: (sql: string) => void
  selectedSchema?: string // Current selected schema from the UI
  initialPrompt?: { sql: string; action: 'explain' } | null // Initial prompt to start conversation
  onInitialPromptProcessed?: () => void // Callback when initial prompt is processed
}

// Truncate SQL for display in chat (keeps full SQL for API)
// Clips in the middle to preserve opening and closing syntax for proper highlighting
function truncateSqlForDisplay(sql: string, maxLines = 10): string {
  const lines = sql.split('\n')
  if (lines.length <= maxLines) {
    return sql
  }
  // Keep more lines at start (opening syntax) and fewer at end (closing syntax)
  const startLines = Math.ceil(maxLines * 0.6)
  const endLines = maxLines - startLines
  const start = lines.slice(0, startLines).join('\n')
  const end = lines.slice(-endLines).join('\n')
  return `${start}\n...\n${end}`
}

// Abbreviate model names for compact display
function abbreviateModelName(name: string, model: string): string {
  // Use display name if it's already short
  if (name.length <= 15) return name

  // Extract key parts from model ID
  const modelLower = model.toLowerCase()

  if (modelLower.includes('claude')) {
    if (modelLower.includes('sonnet')) return 'Sonnet 4'
    if (modelLower.includes('haiku')) return 'Haiku'
    if (modelLower.includes('opus')) return 'Opus 4.5'
  }

  if (modelLower.includes('gpt-4o-mini')) return 'GPT-4o mini'
  if (modelLower.includes('gpt-4o')) return 'GPT-4o'
  if (modelLower.includes('gpt-4-turbo')) return 'GPT-4 Turbo'

  if (modelLower.includes('gemini-1.5-pro')) return 'Gemini 1.5 Pro'
  if (modelLower.includes('gemini-1.5-flash')) return 'Gemini 1.5 Flash'

  // Fallback: use display name
  return name
}

export function Chat({ target, onInsertSQL, onRunSQL, selectedSchema, initialPrompt, onInitialPromptProcessed }: ChatProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [schemaDrawerOpen, setSchemaDrawerOpen] = useState(false)
  const [settings] = useState(() => getAISettings(target))
  const pendingRequest = useRef<AbortController | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [conversationMode, setConversationMode] = useState<'generate' | 'explain'>('generate')

  const [selectedProvider, setSelectedProvider] = useState(settings?.provider ?? '')
  const [schemaMode, setSchemaMode] = useState<SchemaMode>(settings?.schemaMode ?? 'current')
  const [customSchemas, setCustomSchemas] = useState<string[]>(settings?.customSchemas ?? [])

  const { data: providersData, isLoading: isLoadingProviders } = useQuery({
    queryKey: ['ai', 'providers'],
    queryFn: () => aiClient.listAIProviders({}),
  })

  const { data: availableSchemas = emptySchemas } = useSchemas(target)
  const providers = providersData?.providers ?? []

  // Auto-select first provider if none selected
  useEffect(() => {
    if (!selectedProvider && providers.length > 0) {
      setSelectedProvider(providers[0].id)
    }
  }, [providers, selectedProvider])

  // Persist AI settings to storage
  useEffect(() => {
    saveAISettings(target, { provider: selectedProvider, schemaMode, customSchemas })
  }, [selectedProvider, schemaMode, customSchemas, target])

  const currentSchemas = useMemo(() => selectedSchema ? [selectedSchema] : [], [selectedSchema])
  const schemas = schemaMode === 'current' ? currentSchemas
    : schemaMode === 'all' ? availableSchemas : customSchemas

  // Session history contains the original schema. Discard late replies as well
  // as the visible messages whenever the schema selection changes.
  useEffect(() => {
    setMessages([])
    setSessionId(null)
    setConversationMode('generate')
    setIsLoading(false)
    return () => pendingRequest.current?.abort()
  }, [target, selectedProvider, schemaMode, schemas])

  // Handle initial prompt (e.g., from "Explain with AI")
  useEffect(() => {
    if (!initialPrompt || !selectedProvider) return

    pendingRequest.current?.abort()
    const controller = new AbortController()
    pendingRequest.current = controller
    const { signal } = controller

    const processInitialPrompt = async () => {
      // Clear existing conversation
      setMessages([])
      setSessionId(null)

      if (initialPrompt.action === 'explain') {
        // Set conversation mode to explain
        setConversationMode('explain')

        const userMessage: Message = {
          id: Date.now().toString(),
          role: 'user',
          content: `Explain this SQL:\n\n\`\`\`sql\n${truncateSqlForDisplay(initialPrompt.sql)}\n\`\`\``,
        }

        setMessages([userMessage])
        setIsLoading(true)

        try {
          const response = await aiClient.explainSQL({
            ...target,
            providerId: selectedProvider,
            sql: initialPrompt.sql,
            schemas,
            sessionId: '',
          }, { signal })

          if (signal.aborted) return

          if (response.sessionId) {
            setSessionId(response.sessionId)
          }

          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: response.error ? 'Failed to explain SQL:' : response.explanation,
            error: response.error || undefined,
            isExplanation: true,
          }
          setMessages((prev) => [...prev, assistantMessage])
        } catch (err) {
          if (signal.aborted) return

          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: 'An error occurred:',
            error: err instanceof Error ? err.message : 'Unknown error',
            isExplanation: true,
          }
          setMessages((prev) => [...prev, assistantMessage])
        } finally {
          if (!signal.aborted) {
            setIsLoading(false)
            onInitialPromptProcessed?.()
          }
        }
      }
    }

    processInitialPrompt()

    return () => controller.abort()
  }, [initialPrompt, selectedProvider, target, schemaMode, schemas, onInitialPromptProcessed])

  // Get context label for display
  const getContextLabel = () => {
    if (schemaMode === 'current') {
      return selectedSchema || 'No schema'
    }
    if (schemaMode === 'all') {
      return 'All schemas'
    }
    // custom mode
    if (customSchemas.length === 0) return 'No schemas'
    if (customSchemas.length === 1) return customSchemas[0]
    return `${customSchemas[0]} +${customSchemas.length - 1}`
  }

  // Get tooltip text for context selector
  const getContextTooltip = () => {
    if (schemaMode === 'current') return selectedSchema || 'No schema'
    if (schemaMode === 'all') return availableSchemas.join(', ')
    return customSchemas.length === 0 ? 'No schemas' : customSchemas.join(', ')
  }

  const handleSend = async () => {
    if (!input.trim() || isLoading || !selectedProvider) return

    const controller = new AbortController()
    pendingRequest.current = controller
    const { signal } = controller
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      if (conversationMode === 'explain') {
        // Use explainSQL endpoint for explanation conversations
        const response = await aiClient.explainSQL({
          ...target,
          providerId: selectedProvider,
          sql: userMessage.content,
          schemas,
          sessionId: sessionId || '',
        }, { signal })
        if (signal.aborted) return

        // Store session ID from response
        if (response.sessionId) {
          setSessionId(response.sessionId)
        }

        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: response.error ? 'Failed to explain:' : response.explanation,
          error: response.error || undefined,
          isExplanation: true,
        }
        setMessages((prev) => [...prev, assistantMessage])
      } else {
        // Use generateSQL endpoint for SQL generation
        let currentSessionId = sessionId || ''
        let prompt = userMessage.content
        let isAutoRetry = false
        const MAX_AUTO_RETRIES = 2

        for (let attempt = 0; attempt <= MAX_AUTO_RETRIES; attempt++) {
          const response = await aiClient.generateSQL({
            ...target,
            providerId: selectedProvider,
            prompt,
            schemas,
            sessionId: currentSessionId,
          }, { signal })
          if (signal.aborted) return

          // Store session ID from response
          if (response.sessionId) {
            currentSessionId = response.sessionId
            setSessionId(response.sessionId)
          }

          // If there's no SQL or there was an error, stop
          if (!response.sql || response.error) {
            const assistantMessage: Message = {
              id: (Date.now() + attempt * 2 + 1).toString(),
              role: 'assistant',
              content: response.error ? 'Failed to generate SQL:' : '',
              sql: undefined,
              error: response.error || undefined,
              auto: isAutoRetry,
            }
            setMessages((prev) => [...prev, assistantMessage])
            break
          }

          // Validate syntax first (if not last attempt)
          let parseError: Error | null = null
          if (attempt < MAX_AUTO_RETRIES) {
            try {
              await parseSql(response.sql)
            } catch (err) {
              parseError = err instanceof Error ? err : new Error('Unknown syntax error')
            }
          }

          if (signal.aborted) return

          // Use AI-generated SQL as-is (AI handles formatting)
          const assistantMessage: Message = {
            id: (Date.now() + attempt * 2 + 1).toString(),
            role: 'assistant',
            content: '',
            sql: response.sql,
            error: undefined,
            auto: isAutoRetry,
          }
          setMessages((prev) => [...prev, assistantMessage])

          // If validation passed, we're done
          if (!parseError) {
            break
          }

          // Validation failed - add correction message and retry
          const correctionMessage: Message = {
            id: (Date.now() + attempt * 2 + 2).toString(),
            role: 'user',
            content: SYNTAX_CORRECTION.user({ errorMessage: parseError.message }),
            auto: true,
          }
          setMessages((prev) => [...prev, correctionMessage])

          prompt = correctionMessage.content
          isAutoRetry = true
        }
      }
    } catch (err) {
      if (signal.aborted) return
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'An error occurred:',
        error: err instanceof Error ? err.message : 'Unknown error',
      }
      setMessages((prev) => [...prev, assistantMessage])
      // Clear session ID on error (likely session expired)
      setSessionId(null)
    } finally {
      if (!signal.aborted) setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleClearConversation = () => {
    pendingRequest.current?.abort()
    if (initialPrompt) onInitialPromptProcessed?.()
    setIsLoading(false)
    setMessages([])
    setSessionId(null)
    setConversationMode('generate')
  }

  // No providers configured (only show after loading completes)
  if (!isLoadingProviders && providers.length === 0) {
    return (
      <div {...stylex.props(styles.column)}>
        <Sparkles {...stylex.props(styles.sparkles)} />
        <p {...stylex.props(styles.heading)}>Set up SQL chat</p>
        <p {...stylex.props(styles.text)}>
          <a
            href="https://www.pgconsole.com/docs/configuration/config#ai-providers"
            target="_blank"
            rel="noopener noreferrer"
            {...stylex.props(styles.providerLink)}
          >
            Add an AI provider
          </a>
          {' '}in <code>pgconsole.toml</code> to generate and explain queries.
        </p>
      </div>
    )
  }

  const currentProvider = providers.find((p) => p.id === selectedProvider)

  return (
    <div {...stylex.props(styles.column2)}>
      {/* Input area */}
      <div {...stylex.props(styles.header)}>
        {/* Main text input */}
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe the query you need..."
          {...stylex.props(styles.textarea)}
          rows={3}
        />

        {/* Toolbar */}
        <div {...stylex.props(styles.row)}>
            {/* Context selector */}
            <Tooltip>
              <Sheet open={schemaDrawerOpen} onOpenChange={setSchemaDrawerOpen}>
                <TooltipTrigger
                  render={
                    <SheetTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="sm"
                          xstyle={styles.button}
                        />
                      }
                    >
                      <Database {...stylex.props(styles.icon12)} />
                      <span {...stylex.props(styles.caption)}>{getContextLabel()}</span>
                    </SheetTrigger>
                  }
                />
                <SheetBackdrop />
                <SheetPopup side="right" {...stylex.props(styles.sheetPopup)}>
                <SheetHeader>
                  <SheetTitle>Schema Context</SheetTitle>
                </SheetHeader>
                <SheetPanel>
                  <div className={selectors.settings}>
                    <div>
                      <p {...stylex.props(styles.selectWhichSchemasToP)}>
                        Select which schemas to include in the AI context
                      </p>
                      <RadioGroup
                        value={schemaMode}
                        onValueChange={(value) => setSchemaMode(value as SchemaMode)}
                      >
                        <div className={selectors.providerOptions}>
                          <label {...stylex.props(styles.label)}>
                            <RadioGroupItem value="current" />
                            <div {...stylex.props(styles.fill)}>
                              <div {...stylex.props(styles.currentSchemaBlock)}>Current schema</div>
                              <div {...stylex.props(styles.hint)}>
                                {selectedSchema || 'No schema selected'}
                              </div>
                            </div>
                          </label>
                          <label {...stylex.props(styles.label)}>
                            <RadioGroupItem value="all" />
                            <div {...stylex.props(styles.fill)}>
                              <div {...stylex.props(styles.currentSchemaBlock)}>All schemas</div>
                              <div {...stylex.props(styles.hint)}>
                                {availableSchemas.length} schema{availableSchemas.length !== 1 ? 's' : ''}
                              </div>
                            </div>
                          </label>
                          <label {...stylex.props(styles.label)}>
                            <RadioGroupItem value="custom" />
                            <div {...stylex.props(styles.fill)}>
                              <div {...stylex.props(styles.currentSchemaBlock)}>Custom selection</div>
                              <div {...stylex.props(styles.hint)}>
                                Leave all unchecked to send no schema metadata.
                              </div>
                            </div>
                          </label>
                        </div>
                      </RadioGroup>
                    </div>

                    {schemaMode === 'custom' && (
                      <div className={cn(styles.schemaOptions, selectors.schemaOptions)}>
                        <p {...stylex.props(styles.text2)}>Select schemas:</p>
                        <div className={selectors.schemaList}>
                          {availableSchemas.map((schema) => (
                            <label key={schema} {...stylex.props(styles.label2)}>
                              <Checkbox
                                checked={customSchemas.includes(schema)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setCustomSchemas([...customSchemas, schema])
                                  } else {
                                    setCustomSchemas(customSchemas.filter((s) => s !== schema))
                                  }
                                }}
                              />
                              <span {...stylex.props(styles.small)}>{schema}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </SheetPanel>
              </SheetPopup>
              <TooltipPopup side="top">
                {getContextTooltip()}
              </TooltipPopup>
            </Sheet>
            </Tooltip>

            {/* Right side controls */}
            <div {...stylex.props(styles.aligned)}>
              {/* Model selector */}
              <Menu>
                <MenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      xstyle={styles.button2}
                    />
                  }
                >
                  <span {...stylex.props(styles.caption)}>
                    {currentProvider
                      ? abbreviateModelName(currentProvider.name, currentProvider.model)
                      : 'Select model'}
                  </span>
                  <ChevronDown {...stylex.props(styles.chevronDown)} />
                </MenuTrigger>
                <MenuPopup align="end">
                  {providers.map((p) => (
                    <MenuItem
                      key={p.id}
                      onClick={() => setSelectedProvider(p.id)}
                    >
                      {p.model}
                    </MenuItem>
                  ))}
                </MenuPopup>
              </Menu>

              {/* Clear conversation button */}
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClearConversation}
                      disabled={messages.length === 0}
                      xstyle={styles.button3}
                    />
                  }
                >
                  <Eraser {...stylex.props(styles.icon14)} />
                </TooltipTrigger>
                <TooltipPopup side="top">
                  Clear conversation
                </TooltipPopup>
              </Tooltip>

              {/* Send button */}
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleSend}
                      disabled={!input.trim() || isLoading || !selectedProvider}
                      xstyle={styles.button3}
                    />
                  }
                >
                  <Send {...stylex.props(styles.icon14)} />
                </TooltipTrigger>
                <TooltipPopup side="top">
                  Send message
                </TooltipPopup>
              </Tooltip>
            </div>
        </div>
      </div>

      {/* Messages area - newest first */}
      <ScrollArea xstyle={styles.fill}>
        <div className={cn(styles.messages, selectors.messages)}>
          {isLoading && (
            <div {...stylex.props(styles.typingIndicator)}>
              <span {...stylex.props(styles.firstDot)} />
              <span {...stylex.props(styles.secondDot)} />
              <span {...stylex.props(styles.thirdDot)} />
            </div>
          )}
          {[...messages].reverse().map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onInsertSQL={onInsertSQL}
              onRunSQL={onRunSQL}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}

function HighlightedSQL({ sql }: { sql: string }) {
  const tokens = tokenize(sql)

  if (tokens.length === 0) {
    // Fallback to plain text if tokenization fails
    return <code>{sql}</code>
  }

  // Build highlighted segments
  const segments: React.ReactNode[] = []
  let lastIndex = 0

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]

    // Add any unhighlighted text before this token
    if (lastIndex < token.from) {
      segments.push(sql.slice(lastIndex, token.from))
    }

    // Add the highlighted token
    segments.push(
      <span key={i} className={token.class}>
        {sql.slice(token.from, token.to)}
      </span>
    )

    lastIndex = token.to
  }

  // Add any remaining text after the last token
  if (lastIndex < sql.length) {
    segments.push(sql.slice(lastIndex))
  }

  return <code>{segments}</code>
}

const markdownComponents = {
  h2: ({ children }: { children?: React.ReactNode }) => <h2 {...stylex.props(styles.childrenH2)}>{children}</h2>,
  h3: ({ children }: { children?: React.ReactNode }) => <h3 {...stylex.props(styles.childrenH3)}>{children}</h3>,
  p: ({ children }: { children?: React.ReactNode }) => <p {...stylex.props(styles.childrenP)}>{children}</p>,
  ul: ({ children }: { children?: React.ReactNode }) => <ul className={cn(styles.childrenUl, selectors.childrenUl)}>{children}</ul>,
  ol: ({ children }: { children?: React.ReactNode }) => <ol className={cn(styles.childrenOl, selectors.childrenOl)}>{children}</ol>,
  li: ({ children }: { children?: React.ReactNode }) => <li {...stylex.props(styles.childrenLi)}>{children}</li>,
  strong: ({ children }: { children?: React.ReactNode }) => <strong {...stylex.props(styles.childrenStrong)}>{children}</strong>,
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => <a href={href} {...stylex.props(styles.childrenA)} target="_blank" rel="noopener noreferrer">{children}</a>,
  code: ({ children, className }: { children?: React.ReactNode; className?: string }) => {
    const isBlock = className?.includes('language-')
    if (isBlock) {
      const sql = String(children).replace(/\n$/, '')
      return (
        <pre {...stylex.props(styles.pre)}>
          <HighlightedSQL sql={sql} />
        </pre>
      )
    }
    return <code {...stylex.props(styles.childrenCode)}>{children}</code>
  },
  pre: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}

function MessageBubble({
  message,
  onInsertSQL,
  onRunSQL,
}: {
  message: Message
  onInsertSQL: (sql: string) => void
  onRunSQL: (sql: string) => void
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    if (message.sql) {
      navigator.clipboard.writeText(message.sql)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (message.role === 'user') {
    return (
      <div {...stylex.props(styles.column3)}>
        {message.auto && (
          <span {...stylex.props(styles.autoText)}>Auto</span>
        )}
        <div {...stylex.props(styles.text3)}>
          <ReactMarkdown components={markdownComponents}>
            {message.content}
          </ReactMarkdown>
        </div>
      </div>
    )
  }

  return (
    <div className={selectors.messageBody}>
      {message.auto && (
        <span {...stylex.props(styles.autoText)}>Auto</span>
      )}
      {message.error && (
        <div {...stylex.props(styles.errorBlock)}>
          {message.error}
        </div>
      )}
      {message.isExplanation ? (
        <div {...stylex.props(styles.text4)}>
          <ReactMarkdown components={markdownComponents}>
            {message.content}
          </ReactMarkdown>
        </div>
      ) : (
        <>
          {message.content && <div {...stylex.props(styles.contentBlock)}>{message.content}</div>}
          {message.sql && (
            <div {...stylex.props(styles.surface4)}>
              <div {...stylex.props(styles.surface5)}>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onRunSQL(message.sql!)}
                      />
                    }
                  >
                    <Play {...stylex.props(styles.icon12)} />
                  </TooltipTrigger>
                  <TooltipPopup>Run Query</TooltipPopup>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onInsertSQL(message.sql!)}
                      />
                    }
                  >
                    <ArrowLeftToLine {...stylex.props(styles.icon12)} />
                  </TooltipTrigger>
                  <TooltipPopup>Insert to Editor</TooltipPopup>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button variant="ghost" size="icon-xs" onClick={handleCopy} />
                    }
                  >
                    {copied ? (
                      <Check {...stylex.props(styles.check)} />
                    ) : (
                      <Clipboard {...stylex.props(styles.icon12)} />
                    )}
                  </TooltipTrigger>
                  <TooltipPopup>{copied ? 'Copied!' : 'Copy'}</TooltipPopup>
                </Tooltip>
              </div>
              <pre {...stylex.props(styles.pre2)}>
                <HighlightedSQL sql={message.sql} />
              </pre>
            </div>
          )}
        </>
      )}
    </div>
  )
}

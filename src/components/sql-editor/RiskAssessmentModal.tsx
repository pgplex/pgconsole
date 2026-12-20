import * as stylex from '@stylexjs/stylex'
import { shared } from '@/components/ui/shared-styles'
import selectors from './RiskAssessmentModal.module.css'
import { cn } from '@/lib/utils'
import type { DatabaseTarget } from '@/lib/database-target'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { Alert } from '@/components/ui/alert'
import { aiClient } from '@/lib/connect-client'
import ReactMarkdown from 'react-markdown'
import { renderMermaid } from 'beautiful-mermaid'

const styles = stylex.create({
  backdrop: {
    position: 'fixed',
    inset: '0',
    zIndex: 60,
    backgroundColor: 'color-mix(in oklab, var(--color-black) 20%, transparent)',
  },
  viewport: {
    position: 'fixed',
    inset: '0',
    zIndex: 60,
    display: 'grid',
    placeItems: 'center',
    padding: '1rem',
  },
  popup: {
    position: 'relative',
    width: '100%',
    maxWidth: '56rem',
    borderRadius: 'var(--radius-popup)',
    borderWidth: '1px',
    backgroundColor: 'var(--color-white)',
    boxShadow: 'var(--shadow-popup)',
    display: 'flex',
    flexDirection: 'column',
    height: '80vh',
  },
  riskAssessmentTitle: { fontSize: '1.125rem', lineHeight: 'var(--line-height-lg)', fontWeight: 600 },
  x: { width: '1rem', height: '1rem' },
  column: {
    flex: '1 1 0%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minHeight: '0',
    padding: '1.5rem',
  },
  column2: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: '0.75rem',
  },
  spinner: { width: '2rem', height: '2rem', color: 'var(--color-gray-400)' },
  subtleText: { color: 'var(--color-gray-600)' },
  centered: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' },
  alert: { maxWidth: '28rem' },
  semibold: { fontWeight: 600 },
  errorP: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', marginTop: '0.25rem' },
  finding: { borderWidth: '1px', borderRadius: 'var(--radius-panel)', padding: '1rem' },
  findingHeading: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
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
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-700)',
    marginBottom: '0.5rem',
  },
  childrenUl: {
    listStyleType: 'disc',
    listStylePosition: 'inside',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-700)',
    marginBottom: '0.5rem',
  },
  childrenOl: {
    listStyleType: 'decimal',
    listStylePosition: 'inside',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--color-gray-700)',
    marginBottom: '0.5rem',
  },
  small: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)' },
  childrenCode: {
    backgroundColor: 'var(--color-gray-100)',
    paddingInline: '0.25rem',
    paddingBlock: '0.125rem',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    fontFamily: 'var(--font-mono)',
  },
  childrenStrong: { fontWeight: 600, color: 'var(--color-gray-900)' },
  details: { marginTop: '1rem' },
  dependenciesH3: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    fontWeight: 600,
    color: 'var(--color-gray-900)',
    marginBottom: '0.5rem',
  },
  explanation: {
    borderWidth: '1px',
    borderRadius: 'var(--radius-panel)',
    padding: '1rem',
    display: 'flex',
    justifyContent: 'center',
  },
})

interface RiskFinding {
  severity: string
  category: string
  description: string
}

interface RiskAssessmentModalProps {
  open: boolean
  onClose: () => void
  target: DatabaseTarget
  providerId: string
  sqlStatements: string[]
}

function getSeverityBadgeVariant(severity: string): 'destructive' | 'warning' | 'default' {
  switch (severity) {
    case 'high':
      return 'destructive'
    case 'moderate':
      return 'warning'
    default:
      return 'default'
  }
}

export function RiskAssessmentModal({
  open,
  onClose,
  target,
  providerId,
  sqlStatements,
}: RiskAssessmentModalProps) {
  const [loading, setLoading] = useState(true)
  const [assessment, setAssessment] = useState<{
    overallRisk: string
    findings: RiskFinding[]
    dependencyGraph: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [graphSvg, setGraphSvg] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setLoading(true)
      setAssessment(null)
      setError(null)
      setGraphSvg(null)
      return
    }

    const assessRisk = async () => {

      try {
        const response = await aiClient.assessChangeRisk({
          ...target,
          providerId,
          sqlStatements,
          schemas: [], // Use all cached schemas
        })

        if (response.error) {
          setError(response.error)
        } else {
          setAssessment({
            overallRisk: response.overallRisk,
            findings: response.findings,
            dependencyGraph: response.dependencyGraph,
          })
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to assess risk')
      } finally {
        setLoading(false)
      }
    }

    assessRisk()
  }, [open, target, providerId, sqlStatements])

  useEffect(() => {
    if (!assessment?.dependencyGraph) {
      setGraphSvg(null)
      return
    }
    let cancelled = false
    renderMermaid(assessment.dependencyGraph, { transparent: true })
      .then((svg) => { if (!cancelled) setGraphSvg(svg) })
      .catch(() => { if (!cancelled) setGraphSvg(null) })
    return () => { cancelled = true }
  }, [assessment?.dependencyGraph])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop {...stylex.props(styles.backdrop)} />
        <DialogPrimitive.Viewport {...stylex.props(styles.viewport)}>
          <DialogPrimitive.Popup {...stylex.props(styles.popup)}>
            {/* Header */}
            <div {...stylex.props(shared.modalHeader)}>
              <DialogPrimitive.Title {...stylex.props(styles.riskAssessmentTitle)}>
                Risk Assessment
              </DialogPrimitive.Title>
              <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
                <X {...stylex.props(styles.x)} />
              </Button>
            </div>

            {/* Content */}
            <div {...stylex.props(styles.column)}>
              {loading && (
                <div {...stylex.props(styles.column2)}>
                  <Spinner {...stylex.props(styles.spinner)} />
                  <p {...stylex.props(styles.subtleText)}>Assessing changes...</p>
                </div>
              )}

              {error && (
                <div {...stylex.props(styles.centered)}>
                  <Alert variant="error" xstyle={styles.alert}>
                    <p {...stylex.props(styles.semibold)}>Assessment Failed</p>
                    <p {...stylex.props(styles.errorP)}>{error}</p>
                  </Alert>
                </div>
              )}

              {!loading && !error && assessment && (
                <div {...stylex.props(shared.modalBody)}>
                  {/* Findings */}
                  <div className={selectors.body}>
                    {assessment.findings.map((finding, index) => (
                      <div key={`${finding.severity}-${finding.category}-${index}`} className={cn(styles.finding, selectors.finding)}>
                        <div {...stylex.props(styles.findingHeading)}>
                          <Badge variant={getSeverityBadgeVariant(finding.severity)}>
                            {finding.severity.toUpperCase()}
                          </Badge>
                          <span {...stylex.props(styles.semibold)}>{finding.category}</span>
                        </div>
                        <ReactMarkdown
                          components={{
                            h2: ({ children }) => <h2 {...stylex.props(styles.childrenH2)}>{children}</h2>,
                            h3: ({ children }) => <h3 {...stylex.props(styles.childrenH3)}>{children}</h3>,
                            p: ({ children }) => <p {...stylex.props(styles.childrenP)}>{children}</p>,
                            ul: ({ children }) => <ul className={cn(styles.childrenUl, selectors.childrenUl)}>{children}</ul>,
                            ol: ({ children }) => <ol className={cn(styles.childrenOl, selectors.childrenOl)}>{children}</ol>,
                            li: ({ children }) => <li {...stylex.props(styles.small)}>{children}</li>,
                            code: ({ children }) => <code {...stylex.props(styles.childrenCode)}>{children}</code>,
                            strong: ({ children }) => <strong {...stylex.props(styles.childrenStrong)}>{children}</strong>,
                          }}
                        >
                          {finding.description}
                        </ReactMarkdown>
                      </div>
                    ))}
                  </div>

                  {graphSvg && (
                    <div {...stylex.props(styles.details)}>
                      <h3 {...stylex.props(styles.dependenciesH3)}>Dependencies</h3>
                      <div
                        className={cn(styles.explanation, selectors.explanation)}
                        dangerouslySetInnerHTML={{ __html: graphSvg }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

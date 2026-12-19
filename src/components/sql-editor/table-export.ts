import { createContext } from 'react'
import { createId } from '@/lib/create-id'
import { exportStartupTimeoutMs, tableFilename, type TableFormat, type TableTarget } from '@/lib/table-export'
import { toastManager } from '../ui/toast'

export type OpenTableExport = (schema: string, table: string, trigger: HTMLElement) => void
export const TableExportContext = createContext<OpenTableExport | undefined>(undefined)

// A native attachment goes directly to the browser download manager. Each
// request has its own target outside the dialog so a workspace switch or a
// second download cannot interrupt the first.
export function downloadTable(target: TableTarget, format: TableFormat) {
  const frame = document.createElement('iframe')
  frame.hidden = true
  const id = createId()
  frame.name = 'export-' + id
  document.body.append(frame)

  // Attachments never fire load. Only retire the frame after the browser
  // receives this request's attachment headers. If cookies are blocked, stop
  // polling and let page unload clean up rather than cancelling a pending POST.
  const marker = 'pgconsole_export_' + id
  const stopAt = Date.now() + exportStartupTimeoutMs + 60_000
  const cleanup = window.setInterval(() => {
    if (document.cookie.split('; ').includes(marker + '=1')) {
      document.cookie = marker + '=; Path=/; Max-Age=0'
      frame.remove()
      clearInterval(cleanup)
    } else if (Date.now() >= stopAt) {
      clearInterval(cleanup)
    }
  }, 1000)
  frame.onload = () => {
    const doc = frame.contentDocument
    if (doc?.URL === 'about:blank') return
    const message = doc?.contentType === 'text/plain' && doc.body?.textContent
    clearInterval(cleanup)
    frame.remove()
    toastManager.close(frame.name)
    const errorId = toastManager.add({
      type: 'error',
      title: 'Export failed',
      description: message || 'Check your connection and try again.',
      actionProps: {
        children: 'Retry',
        onClick: () => {
          toastManager.close(errorId)
          downloadTable(target, format)
        },
      },
    })
  }

  const form = document.createElement('form')
  form.hidden = true
  form.method = 'post'
  form.action = '/api/export/table?downloadId=' + encodeURIComponent(id)
  form.target = frame.name
  for (const [name, value] of Object.entries({ ...target, format })) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.append(input)
  }
  document.body.append(form)
  form.submit()
  form.remove()
  toastManager.add({
    id: frame.name,
    type: 'info',
    title: 'Download requested',
    description: `${tableFilename(target, format)} · Check browser downloads for progress.`,
  })
}

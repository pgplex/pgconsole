import { createContext } from 'react'
import { createId } from '@/lib/create-id'
import { tableFilename, type TableFormat, type TableTarget } from '@/lib/table-export'
import { toastManager } from '../ui/toast'

export type OpenTableExport = (schema: string, table: string, trigger: HTMLElement) => void
export const TableExportContext = createContext<OpenTableExport | undefined>(undefined)

// A native attachment goes directly to the browser download manager. Each
// request has its own target outside the dialog so a workspace switch or a
// second download cannot interrupt the first.
export function downloadTable(target: TableTarget, format: TableFormat) {
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.name = 'export-' + createId()
  document.body.append(frame)

  // Attachments do not fire load. Only pre-download errors navigate the frame.
  const timeout = window.setTimeout(() => frame.remove(), 5 * 60_000)
  frame.onload = () => {
    const doc = frame.contentDocument
    if (doc?.URL === 'about:blank') return
    const message = doc?.contentType === 'text/plain' && doc.body?.textContent
    clearTimeout(timeout)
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
  form.action = '/api/export/table'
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

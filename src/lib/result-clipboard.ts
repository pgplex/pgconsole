export type CopyResult = (text: string) => Promise<void>

const copyText: CopyResult = text => navigator.clipboard.writeText(text)

function blockCopy(event: Pick<Event, 'preventDefault' | 'stopPropagation'>) {
  event.preventDefault()
  event.stopPropagation()
}

// React capture also covers the row drawer and dialogs rendered in portals.
// Stop the event before nested editors can write their own clipboard data.
export function resultClipboard(hasExport: boolean) {
  return {
    copyResult: hasExport ? copyText : undefined,
    onCopyCapture: hasExport ? undefined : blockCopy,
    onCutCapture: hasExport ? undefined : blockCopy,
  }
}

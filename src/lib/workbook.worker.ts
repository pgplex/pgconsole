import { readWorkbook, WorkbookError } from './read-workbook'

self.onmessage = async (event: MessageEvent<Uint8Array>) => {
  try {
    const workbook = await readWorkbook(event.data)
    self.postMessage({ workbook })
  } catch (error) {
    self.postMessage({ error: error instanceof WorkbookError ? error.message : 'Could not open the workbook. Choose an unencrypted .xlsx file.' })
  }
}

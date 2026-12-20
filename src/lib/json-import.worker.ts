import { jsonCsv, readJson, type JsonField } from './json-import'
import { JsonImportError } from './json-records'

self.onmessage = (event: MessageEvent<{ text: string; lines: boolean; fields?: JsonField[] }>) => {
  const { text, lines, fields } = event.data
  try {
    self.postMessage(fields ? { csv: jsonCsv(text, lines, fields) } : { json: readJson(text, lines) })
  } catch (error) {
    self.postMessage({ error: error instanceof JsonImportError ? error.message : 'Could not read this JSON file.' })
  }
}

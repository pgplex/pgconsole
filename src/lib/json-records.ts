// Keep the original tokens for numbers and nested values. Parsing an entire
// object with JSON.parse would round bigints and silently overwrite duplicate keys.
export class JsonImportError extends Error {}

export type JsonKind = 'JSON array' | 'JSON Lines' | 'JSON object'
export type JsonRecord = Map<string, string>

export function visitJson(text: string, lines: boolean, visit: (fields: JsonRecord, line: number, raw: string) => void): JsonKind {
  let pos = 0
  let line = 1
  let startOfLine = 0
  let count = 0
  const literal = /(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y

  function fail(message: string): never {
    throw new JsonImportError('Line ' + line + ' · Column ' + (pos - startOfLine + 1) + ' — ' + message)
  }

  function skip() {
    while (pos < text.length) {
      const c = text[pos]
      if (c === '\n' || c === '\r') {
        if (c === '\r' && text[pos + 1] === '\n') pos++
        startOfLine = pos + 1
        line++
      } else if (c !== ' ' && c !== '\t') break
      pos++
    }
  }

  function string(): string {
    if (text[pos] !== '"') fail('Expected a quoted key.')
    const start = pos++
    while (pos < text.length) {
      const c = text[pos++]
      if (c === '\\') pos++
      else if (c === '"') {
        try {
          return JSON.parse(text.slice(start, pos))
        } catch {
          fail('Invalid JSON string. Check the escape sequences.')
        }
      } else if (c < ' ') fail('Unescaped control character in string.')
    }
    fail('Unclosed string.')
  }

  function value(depth: number, fields?: JsonRecord) {
    if (depth > 100) fail('JSON nesting exceeds 100 levels.')
    const c = text[pos]
    if (c === '"') {
      string()
      return
    }
    if (c !== '{' && c !== '[') {
      literal.lastIndex = pos
      if (!literal.test(text)) fail('Expected a JSON value.')
      pos = literal.lastIndex
      return
    }
    const end = c === '{' ? '}' : ']'
    const keys = c === '{' ? new Set<string>() : undefined
    pos++
    skip()
    if (text[pos] !== end) {
      while (true) {
        if (keys) {
          const key = string()
          if (keys.has(key)) fail('Duplicate key ' + JSON.stringify(key.slice(0, 100)) + '. Keep one value per key.')
          keys.add(key)
          if (fields && keys.size > 1600) fail('The file has more than 1,600 top-level keys.')
          skip()
          if (text[pos] !== ':') fail('Expected a colon after the key.')
          pos++
          skip()
          const start = pos
          value(depth + 1)
          fields?.set(key, text.slice(start, pos))
        } else value(depth + 1)
        skip()
        if (text[pos] === end) break
        if (text[pos] !== ',') fail('Expected a comma or closing bracket.')
        pos++
        skip()
      }
    }
    pos++
  }

  skip()
  if (pos === text.length) throw new JsonImportError('No data rows. Choose a file containing JSON objects.')
  const array = !lines && text[pos] === '['
  if (array) {
    pos++
    skip()
    if (text[pos] === ']') fail('The array has no rows.')
  }
  while (true) {
    if (text[pos] !== '{') fail(lines ? 'Expected one object per line.' : 'Expected an object for row ' + (count + 1) + '.')
    const start = pos
    const rowLine = line
    const fields: JsonRecord = new Map()
    value(0, fields)
    const end = pos
    const multiline = line !== rowLine
    skip()
    count++
    if (!array && text[pos] === '{') lines = true
    if (lines && multiline) {
      throw new JsonImportError('Line ' + rowLine + ' — JSON Lines requires one complete object per line.')
    }
    visit(fields, rowLine, text.slice(start, end))
    if (array && text[pos] === ',') {
      pos++
      skip()
    } else if (array || !lines || line === rowLine || pos === text.length) break
  }
  if (array) {
    if (text[pos] !== ']') fail('Expected a comma between objects or a closing bracket.')
    pos++
    skip()
  }
  if (pos !== text.length) fail('Unexpected content after the JSON value.')
  return array ? 'JSON array' : lines ? 'JSON Lines' : 'JSON object'
}

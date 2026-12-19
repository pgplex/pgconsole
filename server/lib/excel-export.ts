import { once } from 'node:events'
import { PassThrough, type Writable } from 'node:stream'
import { ZipFile } from 'yazl'

type Column = { name: string; type: number }
type Row = (Buffer | null)[]

const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const officeRel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageRel = 'http://schemas.openxmlformats.org/package/2006/relationships'
const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
const numbers = new Set([20, 21, 23, 26, 700, 701, 1700])
const maxCellLength = 32_767
const maxDataRows = 1_048_576 - 1 // reserve the first row of every sheet for headers

export class ExcelCellTooLong extends Error {
  constructor() {
    super('A value exceeds Excel’s 32,767-character cell limit. Export as CSV or JSON instead.')
  }
}

function columnName(index: number) {
  let name = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + (n - 1) % 26) + name
  }
  return name
}

// Escape both XML markup and Excel's own _xHHHH_ syntax. Inline strings
// keep formula-like input literal without a workbook-wide string dictionary.
function textCell(ref: string, text: string, header = false) {
  if (text.length > maxCellLength) throw new ExcelCellTooLong()
  const value = text.replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_')
    .replace(/[\p{Cc}\uFFFE\uFFFF]/gu, c => {
      if (c === '\n' || c === '\t' || c === '\r') return c
      return '_x' + c.charCodeAt(0).toString(16).padStart(4, '0') + '_'
    })
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\r', '&#13;')
  return `<c r="${ref}" t="inlineStr"${header ? ' s="1"' : ''}><is><t xml:space="preserve">${value}</t></is></c>`
}

function cell(ref: string, type: number, raw: Buffer | null) {
  if (raw === null) return ''
  const value = raw.toString()
  if (type === 16) return `<c r="${ref}" t="b"><v>${value === 't' ? 1 : 0}</v></c>`
  if (numbers.has(type) && /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) {
    // Excel rounds numbers beyond 15 significant digits. Preserve the original
    // text for large identifiers, precise decimals and out-of-range exponents.
    const digits = value.split(/e/i)[0].replace('.', '').replace(/^-?0*/, '')
    const magnitude = Math.abs(Number(value))
    if (!digits.length || (digits.length <= 15 && magnitude >= 2.2250738585072014e-308 && magnitude <= 9.99999999999999e307)) {
      return `<c r="${ref}"><v>${value}</v></c>`
    }
  }
  if (type === 1082 && /^\d{4}-\d\d-\d\d$/.test(value) && value >= '1900-01-01') {
    // Excel's 1900 date system counts a fictitious 29 February.
    const days = Date.parse(value) / 86_400_000 + (value < '1900-03-01' ? 25568 : 25569)
    return `<c r="${ref}" s="2"><v>${days}</v></c>`
  }
  return textCell(ref, value)
}

const styles = `<styleSheet xmlns="${spreadsheet}">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF204675"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

function addWorkbookParts(zip: ZipFile, sheetCount: number) {
  const sheets = Array.from({ length: sheetCount }, (_, i) => i + 1)
  const add = (path: string, xml: string) => zip.addBuffer(Buffer.from(xml), path)
  add('_rels/.rels', `<Relationships xmlns="${packageRel}">
    <Relationship Id="book" Type="${officeRel}/officeDocument" Target="xl/workbook.xml"/>
  </Relationships>`)
  add('xl/styles.xml', styles)
  add('xl/workbook.xml', `<workbook xmlns="${spreadsheet}" xmlns:r="${officeRel}"><sheets>${
    sheets.map(n => `<sheet name="Data ${n}" sheetId="${n}" r:id="sheet${n}"/>`).join('')
  }</sheets></workbook>`)
  add('xl/_rels/workbook.xml.rels', `<Relationships xmlns="${packageRel}">
    <Relationship Id="styles" Type="${officeRel}/styles" Target="styles.xml"/>
    ${sheets.map(n => `<Relationship Id="sheet${n}" Type="${officeRel}/worksheet" Target="worksheets/sheet${n}.xml"/>`).join('')}
  </Relationships>`)
  add('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="${contentType}.sheet.main+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="${contentType}.styles+xml"/>
    ${sheets.map(n => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${contentType}.worksheet+xml"/>`).join('')}
  </Types>`)
}

// Validate the first fetch before committing attachment headers. Later errors
// interrupt the download rather than silently truncating an oversized value.
export function validateExcelRows(rows: Row[]) {
  for (const row of rows) {
    for (const value of row) {
      if (value && value.length > maxCellLength && value.toString().length > maxCellLength) throw new ExcelCellTooLong()
    }
  }
}

export function createExcelWriter(
  columns: Column[], output: Writable, signal: AbortSignal, rowsPerSheet = maxDataRows,
) {
  const refs = columns.map((_, i) => columnName(i))
  const widths = columns.map(({ name, type }, i) => {
    const width = Math.max(Math.min(name.length + 5, 48), type === 16 ? 10 : numbers.has(type) ? 20 : type === 1082 ? 14 : 32)
    return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`
  })
  const header = `<worksheet xmlns="${spreadsheet}">
    <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    ${columns.length ? '<cols>' + widths.join('') + '</cols>' : ''}
    <sheetData><row r="1" ht="20" customHeight="1">${columns.map((c, i) => textCell(refs[i] + '1', c.name, true)).join('')}</row>`

  const zip = new ZipFile()
  zip.on('error', () => output.destroy())
  zip.outputStream.pipe(output, { end: false })
  let sheetCount = 0
  let rowNumber = 1

  function startSheet() {
    const stream = new PassThrough()
    zip.addReadStream(stream, `xl/worksheets/sheet${++sheetCount}.xml`, { compressionLevel: 1 })
    stream.write(header)
    rowNumber = 1
    return stream
  }

  let sheet = startSheet()
  function endSheet() {
    const filter = columns.length ? `<autoFilter ref="A1:${refs.at(-1)}${rowNumber}"/>` : ''
    sheet.end(`</sheetData>${filter}</worksheet>`)
  }

  function dispose() {
    sheet.destroy()
    zip.outputStream.unpipe(output)
  }
  output.once('close', dispose)

  async function add(row: Row) {
    signal.throwIfAborted()
    if (rowNumber > rowsPerSheet) {
      endSheet()
      sheet = startSheet()
    }
    rowNumber++
    const cells = row.map((value, i) => cell(refs[i] + rowNumber, columns[i].type, value))
    if (!sheet.write(`<row r="${rowNumber}">${cells.join('')}</row>`)) await once(sheet, 'drain', { signal })
  }

  async function finish() {
    signal.throwIfAborted()
    endSheet()
    addWorkbookParts(zip, sheetCount)
    const done = once(zip.outputStream, 'end', { signal })
    zip.end()
    await done
    output.off('close', dispose)
  }

  return { add, finish }
}

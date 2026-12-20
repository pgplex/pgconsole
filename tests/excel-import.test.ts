import { PassThrough } from 'node:stream'
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { createExcelWriter } from '../server/lib/excel-export'
import { csvRecords, maxCsvBytes } from '../src/lib/csv-import'
import { columnLetter, selectedCsv, selectSheets, sheetPreview, sourceAddress } from '../src/lib/excel-import'
import { readWorkbook } from '../src/lib/read-workbook'

function workbook(rows: string[], styles = '', epoch1904 = false) {
  const parts: Record<string, Uint8Array> = {
    'xl/workbook.xml': strToU8(`<workbook xmlns:r="rel"><workbookPr date1904="${Number(epoch1904)}"/><sheets>
      ${rows.map((_, i) => `<sheet name="Sheet ${i}" r:id="r${i}"/>`).join('')}
      <sheet name="Hidden" state="veryHidden" r:id="hidden"/>
    </sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<Relationships>
      ${rows.map((_, i) => `<Relationship Type="x/worksheet" Id="r${i}" Target="/xl/worksheets/${i}.xml"/>`).join('')}
      <Relationship Type="x/worksheet" Id="hidden" Target="worksheets/hidden.xml"/>
    </Relationships>`),
    'xl/sharedStrings.xml': strToU8('<sst><si><r><t>order</t></r><rPh><t>ignored</t></rPh><r><t>_id</t></r></si></sst>'),
    'xl/styles.xml': strToU8('<styleSheet>' + styles + '</styleSheet>'),
  }
  rows.forEach((data, i) => {
    parts[`xl/worksheets/${i}.xml`] = strToU8(`<worksheet><sheetData>${data}</sheetData></worksheet>`)
  })
  return zipSync(parts)
}

const header = '<row r="2"><c t="s"><v>0</v></c><c t="inlineStr"><is><t>amount</t></is></c></row>'
const row = '<row r="4"><c t="str"><v>0012</v></c><c><v>12.34567890123456789</v></c></row>'

describe('Excel import', () => {
  it('round trips pgconsole exports and removes only the repeated headers of selected sheets', async () => {
    const output = new PassThrough()
    const chunks: Buffer[] = []
    output.on('data', part => chunks.push(part))
    const columns = ['id', 'note', 'flag', 'date', 'empty', 'blank'].map((name, i) => ({ name, type: [20, 25, 16, 1082, 25, 25][i] }))
    const writer = createExcelWriter(columns, output, new AbortController().signal, 1)
    const note = '=1+1,"_x003C_雪"\r\nnext'
    for (const id of ['9007199254740993', '42']) {
      await writer.add([Buffer.from(id), Buffer.from(note), Buffer.from('t'), Buffer.from('2026-01-03'), Buffer.from(''), null])
    }
    await writer.finish()
    output.end()
    const book = await readWorkbook(Buffer.concat(chunks))
    const single = selectSheets(book, 0, true, false)
    expect(single.count).toBe(1)
    expect(single.matching.map(s => s.name)).toEqual(['Data 2'])
    const both = selectSheets(book, 0, true, true)
    expect([...csvRecords(selectedCsv(both), ',')]).toEqual([
      ['9007199254740993', note, 'TRUE', '2026-01-03', '', null],
      ['42', note, 'TRUE', '2026-01-03', '', null],
    ])
    expect(sourceAddress(both, 2, 1)).toBe('Data 2!B2')
  })

  it('combines only visible sheets with identical, complete, unique headers', async () => {
    const book = await readWorkbook(workbook(['', header + row, header + row, header.replace('amount', 'total') + row, header]))
    expect(book.hidden).toBe(1)
    expect(selectSheets(book, 0, true, false).error).toMatch(/No data/)
    const selection = selectSheets(book, 1, true, true)
    expect(selection.count).toBe(2)
    expect(selection.preview.names).toEqual(['order_id', 'amount'])
    expect(selection.preview.rows[0]).toEqual(['0012', '12.34567890123456789'])
    expect(sourceAddress(selection, 2, 0)).toBe('Sheet 2!A4')
    const noHeader = selectSheets(book, 1, false, true)
    expect(noHeader.matching).toHaveLength(0)
    expect(noHeader.preview.matches.size).toBe(0)
    expect(noHeader.preview.rows[0]).toEqual(['order_id', 'amount'])
    const duplicate = header.replace('amount', 'order_id') + row
    const dups = selectSheets(await readWorkbook(workbook([duplicate, duplicate])), 0, true, true)
    expect(dups.matching).toHaveLength(0)
    expect(dups.preview.matches.size).toBe(0)
  })

  it('uses cached results and reports missing results and Excel errors beyond the sample', async () => {
    const formulas = '<row><c><f>2+3</f><v>5</v></c><c t="b"><f>FALSE()</f><v>0</v></c></row>'
    const book = await readWorkbook(workbook([header + row, header + formulas.repeat(7) +
      '<row r="15"><c><f>1+1</f></c><c t="e"><v>#REF!</v></c></row>']))
    const selection = selectSheets(book, 0, true, true)
    expect(selection.issues.map(i => i.address)).toEqual(['Sheet 1!A15', 'Sheet 1!B15'])
    expect(selection.issues[0].reason).toMatch(/saved formula/)
    expect(selection.selected[1].sampleFormulas.has('B3')).toBe(true)
    expect(sheetPreview(selection.selected[1], true).rows[0]).toEqual(['5', 'FALSE'])
    expect(selectedCsv(selection)).not.toContain('FALSE()')
    expect(selectSheets(book, 0, true, false).issues).toHaveLength(0)
  })

  it('ignores errors in a discarded header and keeps later errors in the same column', async () => {
    const first = '<row/><row r="3"><c t="e"><v>#REF!</v></c><c><f>1+1</f></c></row>'
    const valid = '<row><c><v>42</v></c><c><v>7</v></c></row>'
    const later = '<row r="20"><c><f>2+2</f></c></row>'
    const book = await readWorkbook(workbook([first + valid, first + valid.repeat(8) + later]))
    const data = selectSheets(book, 0, true, false)
    expect(data.issues).toEqual([])
    expect(selectedCsv(data)).toBe('42,7\n')
    expect(selectSheets(book, 0, false, false).issues.map(i => i.address)).toEqual(['Sheet 0!A3', 'Sheet 0!B3'])
    expect(selectSheets(book, 1, true, false).issues).toMatchObject([
      { address: 'Sheet 1!A20', reason: 'No saved formula result' },
    ])
  })

  it('handles sparse references, rich text, and rows with no data', async () => {
    const book = await readWorkbook(workbook(['<row/><row><c r="AA2" t="inlineStr"><is><r><t> A</t></r><r><t>&amp;B</t></r></is></c></row><row><c><v>4</v></c></row>']))
    const data = selectSheets(book, 0, false, false)
    const parsed = [...csvRecords(selectedCsv(data), ',')]
    expect(columnLetter(26)).toBe('AA')
    expect(parsed[0][26]).toBe(' A&B')
    expect(parsed[1][26]).toBeNull()
    expect(parsed).toEqual(data.preview.rows)
    expect(sourceAddress(data, 1)).toBe('Sheet 0 · row 2')
  })

  it('converts dates and times without a timezone shift and flags the fictitious leap day', async () => {
    const styles = '<numFmts><numFmt numFmtId="165" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts>' +
      '<cellXfs><xf numFmtId="14"/><xf numFmtId="165"/><xf numFmtId="21"/></cellXfs>'
    const values = '<row><c><v>59</v></c><c s="1"><v>61.5</v></c><c s="2"><v>0.25</v></c><c><v>60</v></c></row>'
    const normal = await readWorkbook(workbook([values], styles))
    expect(normal.sheets[0].sample[0]).toEqual(['1900-02-28', '1900-03-01 12:00:00', '06:00:00', null])
    expect(selectSheets(normal, 0, false, false).issues[0].column).toBe(3)
    const mac = await readWorkbook(workbook([values], styles, true))
    expect(mac.sheets[0].sample[0][0]).toBe('1904-02-29')
  })

  it('imports month-only formats as dates while preserving minutes and literal units', async () => {
    const formats = ['m', 'mm', 'mmm', 'mmmm', 'mmmmm', 'hh:mm', 'mm:ss', '[m]', '0&quot;m&quot;', '0\\m', '0_m', '0*m']
    const styles = '<numFmts>' + formats.map((code, i) => `<numFmt numFmtId="${165 + i}" formatCode="${code}"/>`).join('') +
      '</numFmts><cellXfs>' + formats.map((_, i) => `<xf numFmtId="${165 + i}"/>`).join('') + '</cellXfs>'
    const values = formats.map((_, i) => `<c s="${i}"><v>${i < 5 ? 46025 : 0.25}</v></c>`).join('')
    const book = await readWorkbook(workbook(['<row>' + values + '</row>'], styles))
    expect(book.sheets[0].sample[0]).toEqual([
      ...Array(5).fill('2026-01-03'), '06:00:00', '06:00:00', ...Array(5).fill('0.25'),
    ])
  })

  it('rejects corrupt input, oversized files and expanded selections above the import limit', async () => {
    await expect(readWorkbook(strToU8('not a zip'))).rejects.toThrow()
    await expect(readWorkbook(new Uint8Array(maxCsvBytes + 1))).rejects.toThrow(/10 MiB/)
    await expect(readWorkbook(workbook(['<row><c r="XFD1"><v>1</v></c></row>']))).rejects.toThrow(/1,600/)
    await expect(readWorkbook(workbook(['<row><c t="s"><v>90</v></c></row>']))).rejects.toThrow()
    const book = await readWorkbook(workbook([header + row, header + row]))
    book.sheets[0].bytes = maxCsvBytes + book.sheets[0].headerBytes
    expect(selectSheets(book, 0, true, false).error).toBeUndefined()
    expect(selectSheets(book, 0, true, true).error).toMatch(/10 MiB/)
  })
})

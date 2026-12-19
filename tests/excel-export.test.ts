import { PassThrough } from 'node:stream'
import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { createExcelWriter, ExcelCellTooLong, validateExcelRows } from '../server/lib/excel-export'

async function workbook(types: number[], rows: (string | null)[][], limit?: number) {
  const output = new PassThrough()
  const parts: Buffer[] = []
  output.on('data', chunk => parts.push(chunk))
  const columns = types.map((type, i) => ({ type, name: i === 0 ? '=a<b&c' : 'column' + i }))
  const writer = createExcelWriter(columns, output, new AbortController().signal, limit)
  for (const row of rows) await writer.add(row.map(v => v === null ? null : Buffer.from(v)))
  await writer.finish()
  output.end()
  const files = unzipSync(Buffer.concat(parts))
  return (path = 'xl/worksheets/sheet1.xml') => strFromU8(files[path])
}

describe('Excel table exports', () => {
  it('keeps formulas and XML markup literal, distinguishing NULL from empty text', async () => {
    const xml = await workbook([25, 25, 25, 25], [
      [' =SUM(A1) ', null, '', '=1+1</t>'],
      ['雪😃\r\n&\t', '_x000A_', '\u0001', '+123'],
    ])
    const sheet = xml()
    expect(sheet).toContain('=a&lt;b&amp;c')
    expect(sheet).toContain('> =SUM(A1) </t>')
    expect(sheet).not.toContain('r="B2"')
    expect(sheet).toContain('<c r="C2" t="inlineStr"><is><t xml:space="preserve"></t>')
    expect(sheet).toContain('=1+1&lt;/t&gt;')
    expect(sheet).not.toContain('<f>')
    expect(sheet).toContain('雪😃&#13;\n&amp;\t')
    expect(sheet).toContain('_x005F_x000A_')
    expect(sheet).toContain('_x0001_')
  })

  it('uses native numbers, booleans and dates and preserves precise values and timestamps as text', async () => {
    const xml = await workbook([20, 1700, 16, 1082, 1184, 701], [
      ['9007199254740993', '-19.25', 't', '1900-02-28', '2026-12-19 10:00:00.123456+05', 'NaN'],
      ['-42', '12.345678901234567', 'f', '1900-03-01', 'infinity', '1e-320'],
    ])
    const sheet = xml()
    expect(sheet).toContain('>9007199254740993</t>')
    expect(sheet).toContain('>12.345678901234567</t>')
    expect(sheet).toContain('<v>-19.25</v>')
    expect(sheet).toContain('<v>-42</v>')
    expect(sheet).toContain('t="b"><v>1</v>')
    expect(sheet).toContain('t="b"><v>0</v>')
    expect(sheet).toContain('s="2"><v>59</v>')
    expect(sheet).toContain('s="2"><v>61</v>')
    expect(sheet).toContain('>2026-12-19 10:00:00.123456+05</t>')
    expect(sheet).toContain('>NaN</t>')
    expect(sheet).toContain('>1e-320</t>')
  })

  it('repeats filterable, frozen headers on overflow sheets without an extra empty sheet', async () => {
    const xml = await workbook([23], [['1'], ['2'], ['3'], ['4']], 2)
    expect(xml('xl/workbook.xml').match(/<sheet /g)).toHaveLength(2)
    expect(xml('xl/_rels/workbook.xml.rels')).toContain('Target="worksheets/sheet2.xml"')
    expect(xml('[Content_Types].xml')).toContain('/xl/worksheets/sheet2.xml')
    for (const n of [1, 2]) {
      const sheet = xml('xl/worksheets/sheet' + n + '.xml')
      expect(sheet).toContain('state="frozen"')
      expect(sheet).toContain('=a&lt;b&amp;c')
      expect(sheet).toContain('autoFilter ref="A1:A3"')
      expect(sheet).toContain(`<c r="A2"><v>${n * 2 - 1}</v>`)
      expect(sheet).toContain(`<c r="A3"><v>${n * 2}</v>`)
    }
  })

  it('cancels finalization when the client stops reading', async () => {
    const controller = new AbortController()
    const output = new PassThrough({ highWaterMark: 1 })
    const writer = createExcelWriter([{ type: 23, name: 'id' }], output, controller.signal)
    await writer.add([Buffer.from('1')])
    const done = writer.finish()
    expect(output.writableNeedDrain).toBe(true)
    controller.abort()
    output.destroy()
    await expect(done).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('handles wide tables and rejects oversized cells without truncation', async () => {
    const full = '雪'.repeat(32_767)
    const xml = await workbook(Array(28).fill(25), [Array(27).fill(null).concat(full)])
    expect(xml()).toContain('autoFilter ref="A1:AB2"')
    expect(xml()).toContain(full)
    expect(() => validateExcelRows([[Buffer.from(full)]])).not.toThrow()
    expect(() => validateExcelRows([[Buffer.from(full + 'a')]])).toThrow(ExcelCellTooLong)
    await expect(workbook([25], [['ok'], [full + 'a']])).rejects.toThrow(ExcelCellTooLong)
  })
})

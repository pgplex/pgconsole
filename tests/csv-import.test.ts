import { describe, expect, it } from 'vitest'
import { csvRecords, detectDelimiter, previewCsv } from '../src/lib/csv-import'

describe('CSV import', () => {
  it('detects separators outside quoted fields and embedded newlines', () => {
    for (const delimiter of [';', ',', '\t', '|']) {
      expect(detectDelimiter('"a,|;\n""b""\t"' + delimiter + 'c\r\n')).toBe(delimiter)
    }
    expect(detectDelimiter('name\nSmith')).toBe(',')
  })

  it('preserves text, escaped quotes, multiline fields, and empty string versus NULL', () => {
    const csv = ',"","a,""b""\r\n雪",  \r\n9007199254740993,00123,=1+2,'
    expect([...csvRecords(csv, ',')]).toEqual([
      [null, '', 'a,"b"\r\n雪', '  '],
      ['9007199254740993', '00123', '=1+2', null],
    ])
  })

  it('matches only unique exact headers and identifies blank or duplicate columns by index', () => {
    const preview = previewCsv('id,id,,ID,__proto__\n1,2,3,4,5', ',', true)
    expect(preview.names).toEqual(['id [1]', 'id [2]', 'Column 3', 'ID', '__proto__'])
    expect([...preview.matches]).toEqual([['ID', 3], ['__proto__', 4]])
    expect(preview.count).toBe(1)
  })

  it('preserves the first row without headers and limits preview to five records', () => {
    const preview = previewCsv('a|b\r1|2\r3|4\r5|6\r7|8\r9|10\r', '|', false)
    expect(preview.names).toEqual(['Column 1', 'Column 2'])
    expect(preview.matches.size).toBe(0)
    expect(preview.count).toBe(6)
    expect(preview.rows).toHaveLength(5)
    expect(preview.rows[0]).toEqual(['a', 'b'])
  })

  it('rejects structural problems even past the preview', () => {
    expect(() => previewCsv('a,b\n', ',', true)).toThrow(/No data rows/)
    expect(() => previewCsv('', ',', false)).toThrow(/No data rows/)
    expect(() => previewCsv('a,b\n"c,d', ',', true)).toThrow(/Unclosed quote in record 2/)
    expect(() => previewCsv('a"b', ',', false)).toThrow(/Unexpected quote/)
    expect(() => previewCsv('"a"b', ',', false)).toThrow(/closing quote/)
    expect(() => previewCsv('a,b\n'.repeat(7) + 'c', ',', true)).toThrow(/Record 8/)
    expect(() => previewCsv('a\0b', ',', false)).toThrow(/zero byte/)
    expect(() => previewCsv('a,b', '', false)).toThrow(/delimiter/)
    expect(() => previewCsv(','.repeat(1600), ',', false)).toThrow(/1,600/)
  })
})

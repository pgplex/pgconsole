import { describe, expect, it, vi } from 'vitest'
import { readSqlFiles } from '@/lib/sql-files'

describe('readSqlFiles', () => {
  it('preserves file order, empty files, whitespace and incomplete SQL, removing only the UTF-8 BOM', async () => {
    const files = [
      new File(['\uFEFF  SELECT 日付\r\nFROM '], 'report.SQL'),
      new File([], 'report.sql'),
    ]
    await expect(readSqlFiles(files)).resolves.toEqual([
      { name: 'report.SQL', content: '  SELECT 日付\r\nFROM ' },
      { name: 'report.sql', content: '' },
    ])
  })

  it('checks extensions and total bytes before reading any files', async () => {
    const large = new File(['a'.repeat(1024 * 1024 - 1)], 'big.sql')
    const read = vi.spyOn(large, 'arrayBuffer')
    await expect(readSqlFiles([large, new File([], 'other.sql.txt')])).rejects.toThrow('other.sql.txt')
    await expect(readSqlFiles([large, new File(['é'], 'two.sql')])).rejects.toThrow('1 MiB')
    expect(read).not.toHaveBeenCalled()
    expect(await readSqlFiles([large, new File(['a'], 'one.sql')])).toHaveLength(2)
  })

  it.each([new Uint8Array([0xff]), 'ab\0cd'])('rejects the entire selection on invalid text', async content => {
    const files = [new File(['SELECT 1'], 'ok.sql'), new File([content], 'bad.sql')]
    await expect(readSqlFiles(files)).rejects.toThrow(/bad\.sql.*UTF-8/)
  })
})

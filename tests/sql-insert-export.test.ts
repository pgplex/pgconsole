import { describe, expect, it } from 'vitest'
import { createInsertWriter } from '../server/lib/sql-insert-export'
import { readSqlFiles } from '../src/lib/sql-files'
import { getEditorInfo } from '../src/lib/sql/editor'
import { tokenize } from '../src/lib/sql/tokenizer'
import { parseSql } from '../src/lib/sql/core'

async function statements(values: (string | null)[], type = 25) {
  const batches: { text: string; count: number }[] = []
  const writer = createInsertWriter('"public"."example"', [
    { name: 'value', type, generated: false, always: false },
  ], async (text, count) => { batches.push({ text, count }) })
  for (const value of values) await writer.add([value === null ? null : Buffer.from(value)])
  await writer.flush()
  return batches
}

describe('SQL INSERT export', () => {
  it.each([0, 99, 100, 101, 256])('batches %i rows without empty statements', async n => {
    const batches = await statements(Array(n).fill('one'))
    expect(batches).toHaveLength(Math.ceil(n / 100))
    expect(batches.map(b => b.count)).toEqual(batches.map((_, i) => Math.min(100, n - 100 * i)))
  })

  it('bounds UTF-8 statement bytes including identifiers and punctuation, allowing one oversized row', async () => {
    const limit = 256 * 1024
    const [empty] = await statements(['', ''])
    const budget = limit - Buffer.byteLength(empty.text)
    const multi = '雪'.repeat(Math.floor(budget / 3))
    const rest = 'x'.repeat(budget % 3)
    const exact = await statements([multi, rest])
    expect(exact).toHaveLength(1)
    expect(Buffer.byteLength(exact[0].text)).toBe(limit)
    const split = await statements([multi, rest + 'x', 'y'.repeat(limit), 'last'])
    expect(split.map(b => b.count)).toEqual([1, 1, 1, 1])
    expect(Buffer.byteLength(split[2].text)).toBeGreaterThan(limit)
  })

  it('emits bare numbers only for exact numeric types and validated tokens', async () => {
    const [numeric] = await statements(['-9007199254740993.001', 'NaN', '1); DELETE FROM x; --'], 1700)
    expect(numeric.text).toContain('(-9007199254740993.001)')
    expect(numeric.text).toContain("('NaN')")
    expect(numeric.text).toContain("('1); DELETE FROM x; --')")
    const [text] = await statements(['0012', null, '', '=SUM(A1)'])
    expect(text.text).toContain("('0012'),\n  (NULL),\n  (''),\n  ('=SUM(A1)')")
  })

  it('opens in the editor and splits Unicode batches into intact INSERT statements', async () => {
    const batches = await statements(Array(101).fill("雪😃'\\b\r\n'); DROP TABLE t; --"))
    const [file] = await readSqlFiles([new File(batches.map(b => b.text), 'export.sql')])
    const { statementRanges } = await getEditorInfo(file.content)
    const tokens = tokenize(file.content)
    expect(tokens.every(t => t.to <= file.content.length)).toBe(true)
    expect(tokens.filter(t => file.content.slice(t.from, t.to) === 'INSERT')).toHaveLength(2)
    const statementsInEditor = statementRanges.map(r => file.content.slice(r.from, r.to).trim())
    expect(statementsInEditor).toEqual(batches.map(b => b.text.trim()))
    for (const statement of statementsInEditor) {
      const parsed = await parseSql(statement)
      expect(parsed.statements.map(s => s.kind)).toEqual(['insert'])
    }
  })
})

import { describe, expect, it } from 'vitest'
import { csvRecords } from '../src/lib/csv-import'
import { jsonAddress, jsonCsv, mapJson, readJson } from '../src/lib/json-import'

const col = (name: string, type = 'text', nullable = true) => ({ name, type, nullable })

describe('JSON import', () => {
  it('preserves numeric tokens, escaped strings, nested values and the order of mapped columns', () => {
    const text = '[{"id":9007199254740993,"price":120.00000000000000009,"meta":{"tags":["a,b",1e99]},' +
      '"text":"雪, \\"hi\\"\\r\\nnext","flag":false,"skip":"private"},{"id":-0,"meta":"42","price":1.00e-5,"text":""}]'
    const data = readJson(text, false)
    expect(data.kind).toBe('JSON array')
    expect(data.source).toContain('120.00000000000000009')
    const plan = mapJson(data, [col('meta', 'jsonb'), col('text'), col('price'), col('flag'), col('id')], data.preview.matches)
    expect(plan.issue).toBeUndefined()
    const csv = jsonCsv(text, false, plan.fields)
    expect(csv).not.toContain('private')
    expect([...csvRecords(csv, ',')]).toEqual([
      ['{"tags":["a,b",1e99]}', '雪, "hi"\r\nnext', '120.00000000000000009', 'false', '9007199254740993'],
      ['"42"', '', '1.00e-5', null, '-0'],
    ])
  })

  it('treats a single object as one row and matches literal keys including special names', () => {
    const text = '{\n"__proto__":1,"x.y":[true,{"a":2}],"constructor":true,"":0\n}'
    const data = readJson(text, false)
    expect(data.kind).toBe('JSON object')
    expect(data.preview.count).toBe(1)
    expect(data.keys).toEqual(['__proto__', 'x.y', 'constructor', ''])
    const plan = mapJson(data, [col('x.y'), col('constructor')], data.preview.matches)
    expect([...csvRecords(jsonCsv(text, false, plan.fields), ',')]).toEqual([['[true,{"a":2}]', 'true']])
    expect(jsonAddress(data, 1, 'x.y')).toBe('Row 1 · "x.y"')
    expect(jsonAddress(data, 0)).toBeUndefined()
  })

  it('discovers late keys and keeps missing, null, and empty strings distinct until conversion', () => {
    const text = '[{"note":""},{},{"note":null},{"note":"a"},{},{},{"late":1}]'
    const data = readJson(text, false)
    expect(data.preview.rows).toHaveLength(5)
    expect(data.preview.names).toEqual(['note', 'late'])
    expect(data.sample[1].has('note')).toBe(false)
    expect(data.sample[2].get('note')).toBe('null')
    const plan = mapJson(data, [col('note'), col('late')], data.preview.matches)
    expect(plan.counts).toEqual([{ column: 'note', missing: 4, nulls: 1 }, { column: 'late', missing: 6, nulls: 0 }])
    expect([...csvRecords(jsonCsv(text, false, plan.fields), ',')].slice(0, 3)).toEqual([['', null], [null, null], [null, null]])
    expect(mapJson(data, [col('late', 'int4', false)], data.preview.matches).issue?.message).toContain('Row 1')
  })

  it('uses physical JSON Lines locations even with blank lines and renamed keys', () => {
    const text = '\r\n{"n":1}\r\n\r\n{"n":null}\r\n{}\n'
    for (const lines of [true, false]) {
      const data = readJson(text, lines)
      expect(data.kind).toBe('JSON Lines')
      expect([...data.lines!]).toEqual([2, 4, 5])
      const plan = mapJson(data, [col('total', 'numeric', false)], new Map([['total', 0]]))
      expect(plan.issue?.message).toBe('Line 4 · "n" is null')
      expect(jsonAddress(data, 3, plan.fields[0].key)).toBe('Line 5 · "n"')
    }
    expect(readJson('{"a":1}\n', true).kind).toBe('JSON Lines')
  })

  it('checks every row of mapped keys for nullability and incompatible nested values', () => {
    const data = readJson('[{"n":1},{"n":2},{"n":3},{"n":4},{"n":5},{"n":[]}]', false)
    expect(mapJson(data, [col('n', 'int8')], data.preview.matches).issue?.message).toContain('Row 6')
    for (const type of ['text', 'varchar', 'json', 'jsonb']) {
      expect(mapJson(data, [col('n', type)], data.preview.matches).issue).toBeUndefined()
    }
    const sparse = readJson('[{"n":1},{"n":2},{}]', false)
    expect(mapJson(sparse, [col('n', 'int8', false)], sparse.preview.matches).issue?.message).toContain('Row 3')
    const bad = readJson('{"n":"\\u0000","valid":"🍋"}', false)
    expect(mapJson(bad, [col('n')], bad.preview.matches).issue?.message).toContain('zero byte')
    expect(mapJson(bad, [col('valid')], bad.preview.matches).issue).toBeUndefined()
  })

  it('rejects malformed, ambiguous and empty input with useful locations', () => {
    for (const invalid of ['', '[]', '{}', '[1]', 'null', '[{}', '[{},]', '{}{}', '{"x":01}', '{"x":1.}',
      '{"x":NaN}', '{"x":"\\q"}', '{"a":1,}', '{"x":[1,]}', '{"a":true} trailing']) {
      expect(() => readJson(invalid, false), invalid).toThrow()
    }
    expect(() => readJson('{"a":1}\n\n{"b":}', true)).toThrow(/Line 3 · Column 6/)
    expect(() => readJson('{"a":1,"\\u0061":2}', false)).toThrow(/Duplicate key/)
    expect(() => readJson('{"x":{"a":1,"a":2}}', false)).toThrow(/Duplicate key/)
    expect(() => readJson('{\n"a":1\n}', true)).toThrow(/one complete object/)
    expect(() => readJson('[{"a":1}]', true)).toThrow(/one object per line/)
  })

  it('bounds nesting, key count, formatted preview and sparse output expansion', () => {
    expect(() => readJson('{"v":' + '['.repeat(101) + '0' + ']'.repeat(101) + '}', false)).toThrow(/100 levels/)
    const wide = Array.from({ length: 1601 }, (_, i) => ({ [i]: i }))
    expect(() => readJson(JSON.stringify(wide), false)).toThrow(/1,600/)
    expect(readJson('{"v":"' + 'a'.repeat(60000) + '"}', false).source).toContain('Preview truncated')
    const fields = Array.from({ length: 1600 }, (_, i) => ({ key: String(i), column: String(i), json: false }))
    expect(() => jsonCsv('[{}' + ',{}'.repeat(6600) + ']', false, fields)).toThrow(/10 MiB/)
  })
})

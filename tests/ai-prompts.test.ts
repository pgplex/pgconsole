import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { loadPrompt, TEXT_TO_SQL } from '../server/ai/prompts'
import { parsePrompt } from '../src/lib/ai/prompt-template'
import { SYNTAX_CORRECTION } from '../src/lib/ai/prompts'

const schema = 'users(id integer, name text)'
const sql = 'SELECT name FROM users;'
const errorMessage = 'syntax error at or near "FORM"'
const examples: Record<string, Record<string, string>> = {
  'text-to-sql': { prompt: 'List user names' },
  'explain-sql': { sql },
  'fix-sql': { sql: 'SELECT name FORM users;', errorMessage },
  'rewrite-sql': { sql },
  'assess-risk': { sqlStatements: 'DELETE FROM users;\n\nDROP TABLE users;' },
  'syntax-correction': { errorMessage },
}

// Exercise candidates alongside the pinned versions, without calling a provider.
const files = readdirSync(new URL('../server/ai/prompts/', import.meta.url))
  .filter(file => file.endsWith('.md'))
  .sort()

describe('prompt versions', () => {
  it.each(files)('%s', filename => {
    const match = /^([a-z][a-z0-9-]*)\.v([1-9]\d*)\.md$/.exec(filename)
    if (!match) throw new Error(`Invalid prompt filename: ${filename}`)
    const [, id, version] = match
    const template = loadPrompt(id, Number(version))
    const params = examples[id]
    expect(params).toBeDefined()

    const system = template.system(schema, id === 'assess-risk' ? undefined : '17')
    const user = template.user(params)
    if (id === 'syntax-correction') expect(system).toBe('')
    else expect(system).toContain(schema)
    for (const value of Object.values(params)) expect(user).toContain(value)
    expect({ system, user }).toMatchSnapshot()
  })
})

describe('prompt rendering', () => {
  it('loads the same correction in the browser and from disk', () => {
    const template = loadPrompt('syntax-correction', SYNTAX_CORRECTION.version)
    expect(SYNTAX_CORRECTION.id).toBe(template.id)
    expect(SYNTAX_CORRECTION.user({ errorMessage })).toBe(template.user({ errorMessage }))
  })

  it('keeps interpolated values literal and preserves user whitespace', () => {
    const literal = '  $$ $& {{version}} {{schema}}\n'
    expect(TEXT_TO_SQL.system(literal, '17')).toContain(literal)
    expect(TEXT_TO_SQL.user({ prompt: literal })).toBe(literal)
  })

  it('reports missing inputs', () => {
    expect(() => SYNTAX_CORRECTION.user({})).toThrow('Missing prompt variable: errorMessage')
  })

  it('rejects invalid metadata and missing user sections', () => {
    expect(() => parsePrompt('# User\nHi')).toThrow(/frontmatter/)
    expect(() => parsePrompt('---\nid: test\nversion: 1\n---\n# System\nHi')).toThrow(/# User/)
  })
})

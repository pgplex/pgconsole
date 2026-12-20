import { readFileSync } from 'node:fs'
import { parsePrompt } from '../../src/lib/ai/prompt-template'

export function loadPrompt(id: string, version: number) {
  const filename = `${id}.v${version}.md`
  const source = readFileSync(new URL(`./prompts/${filename}`, import.meta.url), 'utf8')
  const prompt = parsePrompt(source)
  if (prompt.id !== id || prompt.version !== version) {
    throw new Error(`Prompt frontmatter does not match ${filename}`)
  }
  return prompt
}

export const TEXT_TO_SQL = loadPrompt('text-to-sql', 4)
export const EXPLAIN_SQL = loadPrompt('explain-sql', 4)
export const FIX_SQL = loadPrompt('fix-sql', 1)
export const REWRITE_SQL = loadPrompt('rewrite-sql', 4)
export const ASSESS_RISK = loadPrompt('assess-risk', 1)

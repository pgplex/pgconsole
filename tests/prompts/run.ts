import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { parse } from 'smol-toml'
import { loadPrompt } from '../../server/ai/prompts'
import { generateWithVendor } from '../../server/ai/vendors'
import type { AIProviderConfig } from '../../server/lib/config'
import { cases, schema, type Task } from './cases'

const [, , providerId, output = 'prompt-results.local', ...names] = process.argv
if (!providerId) throw new Error('Pass a provider ID from pgconsole.toml and optionally a new results path')
function readProviders() {
  const source = readFileSync('pgconsole.toml', 'utf8')
  try {
    const { ai } = parse(source) as unknown as { ai?: { providers?: AIProviderConfig[] } }
    return ai?.providers ?? []
  } catch {
    // A TOML parse error can include source lines containing API keys.
    throw new Error('Cannot parse pgconsole.toml')
  }
}

const provider = readProviders().find(p => p.id === providerId)
if (!provider) throw new Error('Unknown provider ID')

// Hold the bad first answer and original chat context constant across retries.
function messages(task: Task, version: number) {
  const prompt = loadPrompt(task.id, version)
  const user = prompt.user(task.input)
  if (!task.previous) return { system: prompt.system(schema, '17'), user, session: '' }
  const original = loadPrompt('text-to-sql', 1)
  const history = [
    { role: 'system', content: original.system(schema, '17') },
    { role: 'user', content: original.user({ prompt: task.previous }) },
    { role: 'assistant', content: task.input.sql },
  ]
  return { system: null, user, session: Buffer.from(JSON.stringify({ messages: history })).toString('base64') }
}

const tasks = (await cases()).filter(t => !names.length || names.includes(t.name))
if (!tasks.length) throw new Error('No matching cases')
const versions = [1, 2, 3, 4]
const jobs = tasks.flatMap((task, i) => versions.map((_, j) => ({ task, version: versions[(i + j) % versions.length] })))
const total = jobs.length
writeFileSync(output, '', { flag: 'wx', mode: 0o600 })
let done = 0
async function worker(p: AIProviderConfig) {
  while (jobs.length) {
    const { task, version } = jobs.shift()!
    const { system, user, session } = messages(task, version)
    const start = Date.now()
    try {
      const response = await generateWithVendor(p.vendor, p.api_key, p.model, system, user, session, p.base_url)
      const record = { model: p.model, id: task.id, name: task.name, version, ms: Date.now() - start, response: response.sql }
      appendFileSync(output, JSON.stringify(record) + '\n')
      if (++done % 10 === 0) console.log(`${done}/${total}`)
    } catch (error) {
      // SDK errors may contain credentials and request headers.
      console.error('Provider call failed', task.id, task.name, version, error instanceof Error ? error.name : 'unknown')
      jobs.length = 0
      process.exitCode = 1
    }
  }
}

console.log(`Running ${total} calls on ${provider.model}. Saving raw responses to ${output}`)
await Promise.all(Array.from({ length: 4 }, () => worker(provider)))

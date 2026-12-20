type Params = Record<string, string | undefined>

// A single pass keeps SQL, schema comments and parser errors literal, even if
// they contain another placeholder or a replacement pattern such as "$&".
function render(template: string, params: Params): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!Object.hasOwn(params, key) || params[key] === undefined) {
      throw new Error(`Missing prompt variable: ${key}`)
    }
    return params[key]
  })
}

export function parsePrompt(source: string) {
  const text = source.replaceAll('\r\n', '\n').trim()
  const header = /^---\nid: ([a-z][a-z0-9-]*)\nversion: ([1-9]\d*)\n---\n/.exec(text)
  if (!header) throw new Error('Expected prompt frontmatter with id and positive integer version')

  const [, id, version] = header
  const sections = text.slice(header[0].length).trim().split(/^# User$/m)
  const [systemSection, userSection] = sections.map(section => section.trim())
  if (sections.length !== 2 || !userSection) throw new Error(`${id}: expected one # User section`)
  if (systemSection && !systemSection.startsWith('# System\n')) {
    throw new Error(`${id}: expected # System before # User`)
  }
  const system = systemSection.slice('# System\n'.length).trim()

  return {
    id,
    version: Number(version),
    system: (schema: string, version?: string) => render(system, { schema, version }),
    user: (params: Params) => render(userSection, params),
  }
}

import { describe, expect, it } from 'vitest'
import { getDeployments, loadConfigFromString, loadDemoConfig } from '../server/lib/config'

const prod = '[[deployments]]\nname="Production"\nurl="https://prod.example.com"\n'

describe('deployment switcher configuration', () => {
  it('only exposes configured display fields and clears them in demo mode', async () => {
    await loadConfigFromString(prod + 'color="#ef4444"\nprivate="ignored"')
    expect(getDeployments()).toStrictEqual([
      { name: 'Production', url: 'https://prod.example.com', color: '#ef4444' },
    ])
    loadDemoConfig(9876)
    expect(getDeployments()).toBeUndefined()
  })

  it.each([
    '/relative', 'javascript:alert(1)', 'file:///etc', 'https://', 'https://user:CANARY@prod.example.com',
    'https://prod.example.com/subpath', 'https://prod.example.com?token=CANARY', 'https://prod.example.com#fragment',
    'https://prod.example.com:99999',
  ])('rejects invalid or ambiguous deployment URLs without echoing credentials %#', async url => {
    const result = loadConfigFromString(`[[deployments]]\nname="Test"\nurl=${JSON.stringify(url)}`)
    await expect(result).rejects.toThrow(/Deployment 1 url/)
    await expect(result).rejects.not.toThrow('CANARY')
  })

  it.each([
    ['[deployments]', 'array of tables'],
    ['[[deployments]]\nname=" "', 'name'],
    ['[[deployments]]\nname="Production"', 'url'],
    [prod + 'color="red"', 'color'],
    [prod + 'color=123', 'color'],
    [prod + prod.replace('prod.example', 'other.example'), 'Duplicate deployment name'],
  ])('rejects malformed and duplicate entries %#', async (text, reason) => {
    await expect(loadConfigFromString(text)).rejects.toThrow(reason)
  })
})

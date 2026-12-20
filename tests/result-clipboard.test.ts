import { afterEach, expect, it, vi } from 'vitest'
import { resultClipboard } from '../src/lib/result-clipboard'

afterEach(() => vi.unstubAllGlobals())

it('withholds the result copy action and cancels native copy and cut without export', () => {
  const clipboard = resultClipboard(false)
  expect(clipboard.copyResult).toBeUndefined()
  for (const handler of [clipboard.onCopyCapture, clipboard.onCutCapture]) {
    const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() }
    handler?.(event)
    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(event.stopPropagation).toHaveBeenCalledOnce()
  }
})

it('allows result clipboard actions and native selection copying with export', async () => {
  const writeText = vi.fn()
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const clipboard = resultClipboard(true)
  expect(clipboard.onCopyCapture).toBeUndefined()
  expect(clipboard.onCutCapture).toBeUndefined()
  await clipboard.copyResult?.('result')
  expect(writeText).toHaveBeenCalledWith('result')
})

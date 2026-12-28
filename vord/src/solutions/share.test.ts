import { afterEach, describe, expect, it, vi } from 'vitest'
import { sharePdf, whatsappLink } from './share'

const file = new File(['pdf'], 'a.pdf', { type: 'application/pdf' })

describe('sharing', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shares the file when the device can', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { share, canShare: () => true })
    expect(await sharePdf(file, 'Quadratics')).toBe(true)
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ files: [file], title: 'Quadratics' }))
  })

  it('reports that a fallback is needed when files cannot be shared', async () => {
    vi.stubGlobal('navigator', { share: vi.fn(), canShare: () => false })
    expect(await sharePdf(file, 'x')).toBe(false)
  })

  it('does not treat a closed share sheet as a failure', async () => {
    vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(new DOMException('', 'AbortError')) })
    expect(await sharePdf(file, 'x')).toBe(true)
  })

  it('puts only text in the WhatsApp link', () => {
    expect(whatsappLink('a & b')).toContain('https://wa.me/?text=')
    expect(whatsappLink('a & b')).toContain('a%20%26%20b')
  })
})

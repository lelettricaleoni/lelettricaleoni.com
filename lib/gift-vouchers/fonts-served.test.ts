import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { config } from '@/proxy'

/**
 * The voucher PDF is drawn in the browser, which fetches its fonts from /fonts/gift-voucher. The proxy must leave
 * that path alone: run through it, /fonts/… was redirected to /it/fonts/…, which is a 404, and the PDF failed.
 */
describe('voucher fonts', () => {
  it('are not sent through the proxy', () => {
    const pattern = new RegExp(`^${config.matcher[0]}$`)
    expect(pattern.test('/fonts/gift-voucher/Lato-Regular.ttf')).toBe(false)
    expect(pattern.test('/manage/gift-vouchers')).toBe(true)
  })

  it('are in public/', () => {
    for (const name of ['Lato-Regular', 'Lato-Italic', 'Lato-Bold', 'Lato-Black', 'Anton-Regular']) {
      expect(existsSync(`public/fonts/gift-voucher/${name}.ttf`), name).toBe(true)
    }
  })
})

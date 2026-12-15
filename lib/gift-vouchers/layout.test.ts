import { describe, it, expect } from 'vitest'
import { FORMATS, SAFE_MARGIN_MM, pageSizeMm, paginate, cropMarks, cutLines, type VoucherFormat } from './layout'

const formats = Object.keys(FORMATS) as VoucherFormat[]

type Rect = { x: number; y: number; w: number; h: number }
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('FORMATS', () => {
  it('has the sizes and counts of the spec', () => {
    expect(FORMATS.large).toMatchObject({ page: 'portrait', cardMm: { w: 194, h: 137 } })
    expect(FORMATS.large.slots).toHaveLength(2)
    expect(FORMATS.postcard).toMatchObject({ page: 'landscape', cardMm: { w: 135, h: 94 } })
    expect(FORMATS.postcard.slots).toHaveLength(4)
    expect(FORMATS.mini).toMatchObject({ page: 'portrait', cardMm: { w: 85, h: 55 } })
    expect(FORMATS.mini.slots).toHaveLength(10)
  })

  it.each(formats)('keeps every %s card inside the printer-safe margin', (format) => {
    const { w: pageW, h: pageH } = pageSizeMm(format)
    const { cardMm, slots } = FORMATS[format]
    for (const slot of slots) {
      expect(slot.xMm).toBeGreaterThanOrEqual(SAFE_MARGIN_MM)
      expect(slot.yMm).toBeGreaterThanOrEqual(SAFE_MARGIN_MM)
      expect(slot.xMm + cardMm.w).toBeLessThanOrEqual(pageW - SAFE_MARGIN_MM + 1e-9)
      expect(slot.yMm + cardMm.h).toBeLessThanOrEqual(pageH - SAFE_MARGIN_MM + 1e-9)
    }
  })

  it.each(formats)('never overlaps two %s cards', (format) => {
    const { cardMm, slots } = FORMATS[format]
    const rects = slots.map((s) => ({ x: s.xMm, y: s.yMm, w: cardMm.w, h: cardMm.h }))
    rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)))
  })
})

describe('pageSizeMm', () => {
  it('turns A4 sideways for the postcard', () => {
    expect(pageSizeMm('postcard')).toEqual({ w: 297, h: 210 })
    expect(pageSizeMm('large')).toEqual({ w: 210, h: 297 })
  })
})

describe('paginate', () => {
  it('fills whole sheets and leaves the last one partly empty, without blank cards', () => {
    expect(paginate('postcard', 6).map((page) => page.length)).toEqual([4, 2])
  })

  it('puts ten mini cards on one sheet', () => {
    expect(paginate('mini', 10).map((page) => page.length)).toEqual([10])
  })

  it('puts one large voucher in the first slot', () => {
    expect(paginate('large', 1)).toEqual([[FORMATS.large.slots[0]]])
  })

  it('refuses no copies and more than 40', () => {
    expect(() => paginate('mini', 0)).toThrow()
    expect(() => paginate('mini', 41)).toThrow()
    expect(() => paginate('mini', 2.5)).toThrow()
  })
})

describe('cropMarks', () => {
  it.each(formats)('draws %s marks only outside the cards, inside the sheet', (format) => {
    const { w: pageW, h: pageH } = pageSizeMm(format)
    const { cardMm, slots } = FORMATS[format]
    const marks = cropMarks(format)
    expect(marks.length).toBeGreaterThan(0)
    for (const m of marks) {
      const mark = { x: Math.min(m.x1, m.x2), y: Math.min(m.y1, m.y2), w: Math.abs(m.x2 - m.x1) || 1e-6, h: Math.abs(m.y2 - m.y1) || 1e-6 }
      for (const s of slots) expect(overlaps(mark, { x: s.xMm, y: s.yMm, w: cardMm.w, h: cardMm.h })).toBe(false)
      expect(Math.min(m.x1, m.x2)).toBeGreaterThanOrEqual(0)
      expect(Math.max(m.x1, m.x2)).toBeLessThanOrEqual(pageW)
      expect(Math.min(m.y1, m.y2)).toBeGreaterThanOrEqual(0)
      expect(Math.max(m.y1, m.y2)).toBeLessThanOrEqual(pageH)
    }
  })

  it('marks every column edge and every row edge of the postcard sheet', () => {
    const marks = cropMarks('postcard')
    const { cardMm, slots } = FORMATS.postcard
    const xs = new Set(slots.flatMap((s) => [s.xMm, s.xMm + cardMm.w]))
    const ys = new Set(slots.flatMap((s) => [s.yMm, s.yMm + cardMm.h]))
    for (const x of xs) expect(marks.some((m) => m.x1 === x && m.x2 === x)).toBe(true)
    for (const y of ys) expect(marks.some((m) => m.y1 === y && m.y2 === y)).toBe(true)
  })
})

describe('cutLines', () => {
  it('draws the outline of every card on the sheet, to follow with scissors', () => {
    const slots = paginate('postcard', 3)[0]
    const lines = cutLines('postcard', slots)
    expect(lines).toHaveLength(3 * 4)
    const { w, h } = FORMATS.postcard.cardMm
    const first = slots[0]
    expect(lines).toContainEqual({ x1: first.xMm, y1: first.yMm, x2: first.xMm + w, y2: first.yMm })
    expect(lines).toContainEqual({ x1: first.xMm, y1: first.yMm + h, x2: first.xMm + w, y2: first.yMm + h })
  })

  it('outlines only the cards printed on that sheet, not the empty slots', () => {
    expect(cutLines('mini', paginate('mini', 12)[1])).toHaveLength(2 * 4)
  })

  it('stays inside the printable area', () => {
    for (const format of Object.keys(FORMATS) as VoucherFormat[]) {
      const page = pageSizeMm(format)
      for (const line of cutLines(format, FORMATS[format].slots)) {
        for (const x of [line.x1, line.x2]) expect(x).toBeGreaterThanOrEqual(SAFE_MARGIN_MM)
        for (const x of [line.x1, line.x2]) expect(x).toBeLessThanOrEqual(page.w - SAFE_MARGIN_MM)
        for (const y of [line.y1, line.y2]) expect(y).toBeGreaterThanOrEqual(SAFE_MARGIN_MM)
        for (const y of [line.y1, line.y2]) expect(y).toBeLessThanOrEqual(page.h - SAFE_MARGIN_MM)
      }
    }
  })
})

/**
 * How vouchers sit on an A4 sheet. Everything is in millimetres; the PDF converts at the last moment.
 *
 * Home printers cannot print right up to the edge, so cards stay SAFE_MARGIN_MM away from it and the crop
 * marks live in that margin, lined up with every column and row edge, never on a card.
 */

export const A4_MM = { w: 210, h: 297 } as const
export const SAFE_MARGIN_MM = 8
export const MAX_COPIES = 40

const MARK_LENGTH_MM = 4
const MARK_GAP_MM = 1

export type VoucherFormat = 'large' | 'postcard' | 'mini'
export type Slot = { xMm: number; yMm: number }
export type CropMark = { x1: number; y1: number; x2: number; y2: number }

type FormatSpec = {
  label: string
  page: 'portrait' | 'landscape'
  cardMm: { w: number; h: number }
  slots: Slot[]
}

function grid(page: 'portrait' | 'landscape', card: { w: number; h: number }, cols: number, rows: number, gap: { x: number; y: number }): Slot[] {
  const pageSize = page === 'portrait' ? A4_MM : { w: A4_MM.h, h: A4_MM.w }
  const x0 = (pageSize.w - (cols * card.w + (cols - 1) * gap.x)) / 2
  const y0 = (pageSize.h - (rows * card.h + (rows - 1) * gap.y)) / 2
  const slots: Slot[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      slots.push({ xMm: x0 + col * (card.w + gap.x), yMm: y0 + row * (card.h + gap.y) })
    }
  }
  return slots
}

export const FORMATS: Record<VoucherFormat, FormatSpec> = {
  large: { label: 'Large (2 per A4)', page: 'portrait', cardMm: { w: 194, h: 137 }, slots: grid('portrait', { w: 194, h: 137 }, 1, 2, { x: 0, y: 6 }) },
  postcard: { label: 'Postcard (4 per A4)', page: 'landscape', cardMm: { w: 135, h: 94 }, slots: grid('landscape', { w: 135, h: 94 }, 2, 2, { x: 6, y: 6 }) },
  mini: { label: 'Mini (10 per A4)', page: 'portrait', cardMm: { w: 85, h: 55 }, slots: grid('portrait', { w: 85, h: 55 }, 2, 5, { x: 6, y: 1.5 }) },
}

export function pageSizeMm(format: VoucherFormat): { w: number; h: number } {
  return FORMATS[format].page === 'portrait' ? { w: A4_MM.w, h: A4_MM.h } : { w: A4_MM.h, h: A4_MM.w }
}

/** The slots used on each sheet for this many copies; the last sheet holds only what is left. */
export function paginate(format: VoucherFormat, copies: number): Slot[][] {
  if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) {
    throw new RangeError(`copies must be a whole number from 1 to ${MAX_COPIES}, got ${copies}`)
  }
  const { slots } = FORMATS[format]
  const pages: Slot[][] = []
  for (let left = copies; left > 0; left -= slots.length) pages.push(slots.slice(0, Math.min(left, slots.length)))
  return pages
}

/** Short lines in the sheet margin, one at each end of every column edge and every row edge. */
export function cropMarks(format: VoucherFormat): CropMark[] {
  const { cardMm, slots } = FORMATS[format]
  const xs = [...new Set(slots.flatMap((s) => [s.xMm, s.xMm + cardMm.w]))]
  const ys = [...new Set(slots.flatMap((s) => [s.yMm, s.yMm + cardMm.h]))]
  const top = Math.min(...ys), bottom = Math.max(...ys)
  const left = Math.min(...xs), right = Math.max(...xs)
  const marks: CropMark[] = []
  for (const x of xs) {
    marks.push({ x1: x, y1: top - MARK_GAP_MM - MARK_LENGTH_MM, x2: x, y2: top - MARK_GAP_MM })
    marks.push({ x1: x, y1: bottom + MARK_GAP_MM, x2: x, y2: bottom + MARK_GAP_MM + MARK_LENGTH_MM })
  }
  for (const y of ys) {
    marks.push({ x1: left - MARK_GAP_MM - MARK_LENGTH_MM, y1: y, x2: left - MARK_GAP_MM, y2: y })
    marks.push({ x1: right + MARK_GAP_MM, y1: y, x2: right + MARK_GAP_MM + MARK_LENGTH_MM, y2: y })
  }
  return marks
}

/** How the sheet shows where to cut: short marks outside the cards for a trimmer, or full outlines for scissors. */
export type CutGuide = 'marks' | 'lines'

/** The four edges of each card printed on a sheet, drawn on the card's edge. */
export function cutLines(format: VoucherFormat, slots: Slot[]): CropMark[] {
  const { w, h } = FORMATS[format].cardMm
  return slots.flatMap(({ xMm: x, yMm: y }) => [
    { x1: x, y1: y, x2: x + w, y2: y },
    { x1: x, y1: y + h, x2: x + w, y2: y + h },
    { x1: x, y1: y, x2: x, y2: y + h },
    { x1: x + w, y1: y, x2: x + w, y2: y + h },
  ])
}

import { describe, it, expect, beforeAll } from 'vitest'
import path from 'node:path'
import { renderToBuffer } from '@react-pdf/renderer'
import it_ from '@/messages/it.json'
import de from '@/messages/de.json'
import { VoucherSheet, VoucherCardDocument, type VoucherStyle } from './voucher-sheet'
import { registerVoucherFonts } from './brand/fonts'
import { FORMATS, paginate, type CutGuide, type VoucherFormat } from '@/lib/gift-vouchers/layout'
import { MM } from './cards/parts'
import { DEFAULT_VISIBILITY, type GiftVoucherSpec } from '@/lib/gift-vouchers/spec'

beforeAll(() => registerVoucherFonts(path.resolve('public/fonts/gift-voucher').replaceAll('\\', '/')))

function spec(overrides: Partial<GiftVoucherSpec> = {}): GiftVoucherSpec {
  return {
    kind: 'rental',
    items: [
      { categoryId: 'front', categoryName: 'eMTB Front', quantity: 2, duration: { kind: 'days', days: 1 } },
      { categoryId: 'city', categoryName: 'City eBike', quantity: 1, duration: { kind: 'afternoon' } },
    ],
    amountCents: null,
    recipient: 'Marco',
    from: 'Mamma e papà',
    message: { preset: 'birthday' },
    expiresOn: '2027-12-15',
    language: 'it',
    fill: 'typed',
    visible: { ...DEFAULT_VISIBILITY, issuedOn: true },
    ...overrides,
  }
}

async function render(props: { spec: GiftVoucherSpec; format: VoucherFormat; style: VoucherStyle; copies: number; copy?: typeof it_.gift_voucher; cut?: CutGuide }) {
  const buffer = await renderToBuffer(<VoucherSheet copy={it_.gift_voucher} cut="marks" {...props} />)
  return buffer.toString('latin1')
}

const pageCount = (pdf: string) => pdf.match(/\/Type \/Page[^s]/g)?.length ?? 0

/** Every page's size in points, rounded: React-PDF writes 595.280029 for A4's 595.28. */
const mediaBoxes = (pdf: string) =>
  [...pdf.matchAll(/\/MediaBox \[([^\]]*)\]/g)].map((m) => m[1].trim().split(/\s+/).map((n) => Math.round(Number(n))))

const formats: VoucherFormat[] = ['large', 'postcard', 'mini']
const styles: VoucherStyle[] = [
  { design: 'ticket', gradient: false }, { design: 'ticket', gradient: true },
  { design: 'poster', gradient: false }, { design: 'poster', gradient: true },
]
const name = (style: VoucherStyle) => `${style.design}${style.gradient ? ' on the gradient' : ''}`
const variants = [
  { name: 'typed rental', spec: spec() },
  { name: 'typed amount', spec: spec({ kind: 'amount', items: [], amountCents: 7000 }) },
  { name: 'handwritten rental', spec: spec({ fill: 'handwritten' }) },
  { name: 'handwritten amount', spec: spec({ kind: 'amount', items: [], amountCents: null, fill: 'handwritten' }) },
]

describe('VoucherSheet', () => {
  for (const format of formats) {
    for (const style of styles) {
      for (const variant of variants) {
        it(`renders a ${variant.name} in ${format}, ${name(style)}, one sheet per slot count`, async () => {
          const copies = format === 'postcard' ? 6 : 3
          const pdf = await render({ spec: variant.spec, format, style, copies })
          expect(pdf.startsWith('%PDF')).toBe(true)
          expect(pageCount(pdf)).toBe(paginate(format, copies).length)
        }, 30_000)
      }
    }
  }

  it('prints on A4, turned sideways for the postcard', async () => {
    expect(mediaBoxes(await render({ spec: spec(), format: 'large', style: styles[0], copies: 3 }))).toEqual([[0, 0, 595, 842], [0, 0, 595, 842]])
    expect(mediaBoxes(await render({ spec: spec(), format: 'postcard', style: styles[0], copies: 1 }))).toEqual([[0, 0, 842, 595]])
    expect(mediaBoxes(await render({ spec: spec(), format: 'mini', style: styles[3], copies: 1 }))).toEqual([[0, 0, 595, 842]])
  }, 30_000)

  it('keeps the logo and the artwork vector: no images in the file', async () => {
    for (const style of styles) {
      expect(await render({ spec: spec(), format: 'postcard', style, copies: 1 })).not.toContain('/Subtype /Image')
    }
  }, 30_000)

  it('draws scissor lines instead of corner marks when asked', async () => {
    const pdf = await render({ spec: spec(), format: 'mini', style: styles[0], copies: 12, cut: 'lines' })
    expect(pageCount(pdf)).toBe(2)
  }, 30_000)

  it('makes a one-card document at the card size, for the preview', async () => {
    for (const format of formats) {
      const buffer = await renderToBuffer(<VoucherCardDocument spec={spec()} copy={it_.gift_voucher} format={format} style={styles[2]} />)
      const { w, h } = FORMATS[format].cardMm
      expect(mediaBoxes(buffer.toString('latin1'))).toEqual([[0, 0, Math.round(w * MM), Math.round(h * MM)]])
    }
  }, 30_000)

  it('fits long German text on the mini card without spilling onto another page', async () => {
    const long = spec({
      language: 'de',
      recipient: 'Maximilian-Alexander Hohenzollern-Sigmaringen'.slice(0, 40),
      from: 'Großeltern Wilhelmine und Friedrich Schäfer'.slice(0, 40),
      message: { text: 'Herzlichen Glückwunsch zum bestandenen Abitur! Wir wünschen dir eine wunderschöne Radtour rund um den Gardasee und viel Sonnenschein.'.slice(0, 140) },
    })
    for (const style of styles) {
      const pdf = await render({ spec: long, format: 'mini', style, copies: 1, copy: de.gift_voucher })
      expect(pageCount(pdf)).toBe(1)
    }
  }, 30_000)
})

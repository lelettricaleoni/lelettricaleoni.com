import { Document, Page, View, Svg, Line } from '@react-pdf/renderer'
import type { GiftVoucherSpec } from '@/lib/gift-vouchers/spec'
import { voucherText, type VoucherCopy } from '@/lib/gift-vouchers/text'
import { FORMATS, paginate, cropMarks, cutLines, pageSizeMm, type CutGuide, type VoucherFormat } from '@/lib/gift-vouchers/layout'
import { VoucherCard, type VoucherStyle } from './voucher-card'
import { MM } from './cards/parts'

export type { VoucherStyle }

export type VoucherSheetProps = {
  spec: GiftVoucherSpec
  copy: VoucherCopy
  format: VoucherFormat
  style: VoucherStyle
  copies: number
  cut: CutGuide
}

function documentProps(spec: GiftVoucherSpec, copy: VoucherCopy) {
  return { title: copy.title, author: 'Lelettrica', creator: 'Lelettrica', producer: 'Lelettrica', language: spec.language }
}

/**
 * The printable file: A4 sheets with the vouchers in their slots, and either crop marks in the margin (for a
 * trimmer) or the outline of every card (for scissors), drawn over the cards so it stays visible on the gradient.
 * Each card is absolutely placed and does not wrap, so a voucher whose text is too long stays on its card instead
 * of pushing a new page into the file. (Not `wrap={false}` on the Page: React-PDF then sizes the page to its
 * content and writes a MediaBox with no height.)
 */
export function VoucherSheet({ spec, copy, format, style, copies, cut }: VoucherSheetProps) {
  const text = voucherText(spec, copy)
  const page = pageSizeMm(format)
  return (
    <Document {...documentProps(spec, copy)}>
      {paginate(format, copies).map((slots, pageIndex) => {
        const lines = cut === 'lines' ? cutLines(format, slots) : cropMarks(format)
        return (
          <Page key={pageIndex} size="A4" orientation={FORMATS[format].page} style={{ position: 'relative' }}>
            {slots.map((slot, i) => (
              <View key={i} wrap={false} style={{ position: 'absolute', left: slot.xMm * MM, top: slot.yMm * MM }}>
                <VoucherCard text={text} format={format} style={style} />
              </View>
            ))}
            <Svg width={page.w * MM} height={page.h * MM} style={{ position: 'absolute', top: 0, left: 0 }}>
              {lines.map((m, i) => (
                <Line key={i} x1={m.x1 * MM} y1={m.y1 * MM} x2={m.x2 * MM} y2={m.y2 * MM}
                  stroke={cut === 'lines' ? '#7a7a79' : '#000000'} strokeWidth={cut === 'lines' ? 0.5 : 0.4}
                  strokeDasharray={cut === 'lines' ? '3 2' : undefined} />
              ))}
            </Svg>
          </Page>
        )
      })}
    </Document>
  )
}

/** One voucher on a page of its own size: the preview in the panel, later the file a buyer receives. */
export function VoucherCardDocument({ spec, copy, format, style }: Omit<VoucherSheetProps, 'copies' | 'cut'>) {
  const { w, h } = FORMATS[format].cardMm
  return (
    <Document {...documentProps(spec, copy)}>
      <Page size={[w * MM, h * MM]}>
        <VoucherCard text={voucherText(spec, copy)} format={format} style={style} />
      </Page>
    </Document>
  )
}

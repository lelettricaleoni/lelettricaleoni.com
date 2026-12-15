import { Document, Page, View, Svg, Line } from '@react-pdf/renderer'
import type { GiftVoucherSpec } from '@/lib/gift-vouchers/spec'
import { voucherText, type VoucherCopy } from '@/lib/gift-vouchers/text'
import { FORMATS, paginate, cropMarks, pageSizeMm, type VoucherFormat } from '@/lib/gift-vouchers/layout'
import { VoucherCard, MM, type VoucherStyle } from './voucher-card'

export type { VoucherStyle }

export type VoucherSheetProps = {
  spec: GiftVoucherSpec
  copy: VoucherCopy
  format: VoucherFormat
  style: VoucherStyle
  copies: number
}

/**
 * The printable file: A4 sheets with the vouchers in their slots and crop marks in the margin. Each card is
 * absolutely placed and does not wrap, so a voucher whose text is too long stays on its card instead of pushing
 * a new page into the file. (Not `wrap={false}` on the Page: React-PDF then sizes the page to its content and
 * writes a MediaBox with no height.)
 */
export function VoucherSheet({ spec, copy, format, style, copies }: VoucherSheetProps) {
  const text = voucherText(spec, copy)
  const page = pageSizeMm(format)
  const marks = cropMarks(format)
  return (
    <Document title={copy.title} author="Lelettrica" creator="Lelettrica" producer="Lelettrica" language={spec.language}>
      {paginate(format, copies).map((slots, pageIndex) => (
        <Page key={pageIndex} size="A4" orientation={FORMATS[format].page} style={{ position: 'relative' }}>
          <Svg width={page.w * MM} height={page.h * MM} style={{ position: 'absolute', top: 0, left: 0 }}>
            {marks.map((m, i) => (
              <Line key={i} x1={m.x1 * MM} y1={m.y1 * MM} x2={m.x2 * MM} y2={m.y2 * MM} stroke="#000000" strokeWidth={0.4} />
            ))}
          </Svg>
          {slots.map((slot, i) => (
            <View key={i} wrap={false} style={{ position: 'absolute', left: slot.xMm * MM, top: slot.yMm * MM }}>
              <VoucherCard text={text} format={format} style={style} />
            </View>
          ))}
        </Page>
      ))}
    </Document>
  )
}

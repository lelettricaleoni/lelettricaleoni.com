import type { VoucherText } from '@/lib/gift-vouchers/text'
import { FORMATS, type VoucherFormat } from '@/lib/gift-vouchers/layout'
import { MM } from './cards/parts'
import { TicketCard } from './cards/ticket'
import { PosterCard } from './cards/poster'

export type VoucherDesign = 'ticket' | 'poster'
/** A design, on white or on the brand gradient (which uses a lot of ink on a home printer). */
export type VoucherStyle = { design: VoucherDesign; gradient: boolean }

const DESIGNS = { ticket: TicketCard, poster: PosterCard } as const

/**
 * One voucher at its format's size. It only lays out words already decided by voucherText.
 * `code` is where a voucher's own code will go once vouchers are saved; nothing shows it yet.
 */
export function VoucherCard({ text, format, style }: { text: VoucherText; format: VoucherFormat; style: VoucherStyle; code?: string }) {
  const { w, h } = FORMATS[format].cardMm
  const Card = DESIGNS[style.design]
  return <Card text={text} width={w * MM} height={h * MM} gradient={style.gradient} />
}

import type it from '@/messages/it.json'
import { BUSINESS_CONTACT } from '@/lib/business-contact'
import type { GiftVoucherSpec, RentalDuration, VoucherLanguage } from './spec'

/**
 * The words printed on a voucher, decided here once so the PDF only lays them out.
 *
 * A field is absent when it is switched off, and — on a voucher filled in on the site — when it was left
 * empty: the card never prints a label with nothing after it. On a voucher filled in by hand, a field that
 * is switched on becomes its label followed by a line to write on.
 */

export type VoucherCopy = (typeof it)['gift_voucher']

export type VoucherText = {
  title: string
  recipient?: string
  from?: string
  items?: string[]
  amount?: string
  amountNote?: string
  rentalNote?: string
  message?: string
  expiresOn?: string
  issuedOn?: string
  stamp?: string
  contacts?: string[]
}

const LOCALE_TAG: Record<VoucherLanguage, string> = { it: 'it-IT', en: 'en-GB', de: 'de-DE' }
const BLANK_SHORT = '________'
const BLANK_LONG = '________________'

/** Intl puts narrow and non-breaking spaces in money and dates; the PDF fonts are safest with plain ones. */
const plainSpaces = (value: string) => value.replace(/[  ]/g, ' ')

export function formatDuration(duration: RentalDuration, copy: VoucherCopy): string {
  if (duration.kind === 'afternoon') return copy.duration.afternoon
  return duration.days === 1 ? copy.duration.day_one : copy.duration.day_other.replace('{n}', String(duration.days))
}

function formatAmount(cents: number, language: VoucherLanguage): string {
  const whole = cents % 100 === 0
  return plainSpaces(
    new Intl.NumberFormat(LOCALE_TAG[language], {
      style: 'currency', currency: 'EUR', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2,
    }).format(cents / 100),
  )
}

function formatDate(isoDate: string, language: VoucherLanguage): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat(LOCALE_TAG[language], { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)))
}

export function voucherText(spec: GiftVoucherSpec, copy: VoucherCopy): VoucherText {
  const { visible, language } = spec
  const byHand = spec.fill === 'handwritten'
  const nonEmpty = (value: string) => (value.trim() ? value.trim() : undefined)
  const labelled = (label: string, value: string | undefined) => (byHand ? `${label} ${BLANK_LONG}` : value && `${label} ${value}`)

  const text: VoucherText = { title: copy.title }

  if (visible.recipient) text.recipient = labelled(copy.for, nonEmpty(spec.recipient))
  if (visible.from) text.from = labelled(copy.from, nonEmpty(spec.from))

  if (spec.kind === 'rental') {
    text.items = byHand
      ? Array.from({ length: 2 }, () =>
          `${copy.handwritten.bikes} ____  ${copy.handwritten.type} ${BLANK_LONG}  ${copy.handwritten.duration} ${BLANK_SHORT}`)
      : spec.items.map((item) => `${item.quantity} × ${item.categoryName} · ${formatDuration(item.duration, copy)}`)
    text.rentalNote = copy.rental_note
  } else {
    text.amount = byHand
      ? `${copy.handwritten.value} € ${BLANK_SHORT}`
      : spec.amountCents === null ? undefined : formatAmount(spec.amountCents, language)
    text.amountNote = copy.amount_note
  }

  if (visible.message && !byHand && spec.message) {
    text.message = 'preset' in spec.message ? copy.presets[spec.message.preset] : nonEmpty(spec.message.text)
  }
  if (visible.expiresOn) {
    text.expiresOn = labelled(copy.valid_until, spec.expiresOn ? formatDate(spec.expiresOn, language) : undefined)
  }
  if (visible.issuedOn) text.issuedOn = `${copy.issued_on} ${BLANK_SHORT}`
  if (visible.stamp) text.stamp = copy.stamp
  if (visible.contacts) {
    text.contacts = [BUSINESS_CONTACT.address, BUSINESS_CONTACT.phone, BUSINESS_CONTACT.web, BUSINESS_CONTACT.email]
  }

  for (const key of Object.keys(text) as (keyof VoucherText)[]) if (text[key] === undefined) delete text[key]
  return text
}

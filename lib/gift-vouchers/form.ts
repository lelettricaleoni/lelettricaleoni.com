import { toCents } from '@/lib/money'
import type { CutGuide, VoucherFormat } from './layout'
import {
  DEFAULT_VISIBILITY, defaultExpiresOn, isDurationAllowed,
  type CategoryOption, type FieldKey, type GiftVoucherSpec, type PresetMessage, type RentalDuration, type VoucherLanguage,
} from './spec'

/**
 * What the panel's voucher form holds: the spec plus the print choices, in the shape the inputs want (the amount as
 * the text typed, the message as a mode). formToSpec turns it into the spec the PDF is drawn from.
 */
export type FormItem = { key: string; categoryId: string; quantity: number; duration: RentalDuration }

export type VoucherForm = {
  kind: GiftVoucherSpec['kind']
  items: FormItem[]
  amountText: string
  recipient: string
  from: string
  messageMode: 'none' | 'preset' | 'custom'
  preset: PresetMessage
  customText: string
  expiresOn: string
  language: VoucherLanguage
  fill: GiftVoucherSpec['fill']
  visible: Record<FieldKey, boolean>
  format: VoucherFormat
  design: 'ticket' | 'poster'
  /** On the brand gradient instead of white: striking, and a lot of ink on a home printer. */
  gradient: boolean
  cut: CutGuide
  copies: number
}

let itemKeys = 0

export function newItem(category: CategoryOption): FormItem {
  return { key: `item-${++itemKeys}`, categoryId: category.id, quantity: 1, duration: { kind: 'days', days: 1 } }
}

/** Moves a line to another category; a duration that category does not offer goes back to one day. */
export function withCategory(item: FormItem, category: CategoryOption): FormItem {
  const duration = isDurationAllowed(category, item.duration) ? item.duration : { kind: 'days' as const, days: 1 }
  return { ...item, categoryId: category.id, duration }
}

export function initialForm(now: Date, categories: CategoryOption[]): VoucherForm {
  return {
    kind: 'rental',
    items: categories.length > 0 ? [newItem(categories[0])] : [],
    amountText: '',
    recipient: '',
    from: '',
    messageMode: 'none',
    preset: 'birthday',
    customText: '',
    expiresOn: defaultExpiresOn(now),
    language: 'it',
    fill: 'typed',
    visible: { ...DEFAULT_VISIBILITY },
    format: 'postcard',
    design: 'ticket',
    gradient: false,
    cut: 'marks',
    copies: 1,
  }
}

function amountCents(text: string): number | null {
  if (text.trim() === '') return null
  const euros = Number(text)
  return Number.isFinite(euros) ? toCents(euros) : null
}

/** The spec the voucher is drawn from. It may still be invalid (an amount out of range): check it with the schema. */
export function formToSpec(form: VoucherForm, categories: CategoryOption[]): GiftVoucherSpec {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const customText = form.customText.trim()
  return {
    kind: form.kind,
    items: form.kind !== 'rental' ? [] : form.items.flatMap((item) => {
      const category = byId.get(item.categoryId)
      return category ? [{ categoryId: category.id, categoryName: category.name, quantity: item.quantity, duration: item.duration }] : []
    }),
    amountCents: form.kind === 'amount' ? amountCents(form.amountText) : null,
    recipient: form.recipient.trim(),
    from: form.from.trim(),
    message: form.messageMode === 'preset' ? { preset: form.preset } : form.messageMode === 'custom' && customText ? { text: customText } : null,
    expiresOn: form.expiresOn || null,
    language: form.language,
    fill: form.fill,
    visible: form.visible,
  }
}

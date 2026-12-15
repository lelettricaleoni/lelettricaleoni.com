import { describe, it, expect } from 'vitest'
import it_ from '@/messages/it.json'
import en from '@/messages/en.json'
import de from '@/messages/de.json'
import { voucherText, formatDuration } from './text'
import { BUSINESS_CONTACT } from '@/lib/business-contact'
import { DEFAULT_VISIBILITY, PRESET_MESSAGES, type GiftVoucherSpec } from './spec'

const copies = { it: it_.gift_voucher, en: en.gift_voucher, de: de.gift_voucher }

function spec(overrides: Partial<GiftVoucherSpec> = {}): GiftVoucherSpec {
  return {
    kind: 'rental',
    items: [{ categoryId: 'front', categoryName: 'eMTB Front', quantity: 2, duration: { kind: 'days', days: 1 } }],
    amountCents: null,
    recipient: 'Marco',
    from: 'Mamma e papà',
    message: { preset: 'birthday' },
    expiresOn: '2027-12-15',
    language: 'it',
    fill: 'typed',
    visible: { ...DEFAULT_VISIBILITY },
    ...overrides,
  }
}

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value).flatMap(([key, child]) => keysOf(child, prefix ? `${prefix}.${key}` : key)).sort()
}

describe('gift_voucher messages', () => {
  it('has the same keys in Italian, English and German', () => {
    expect(keysOf(copies.en)).toEqual(keysOf(copies.it))
    expect(keysOf(copies.de)).toEqual(keysOf(copies.it))
  })

  it('has every preset message', () => {
    for (const copy of Object.values(copies)) expect(Object.keys(copy.presets).sort()).toEqual([...PRESET_MESSAGES].sort())
  })
})

describe('formatDuration', () => {
  it('says one day, several days and the afternoon in the voucher language', () => {
    expect(formatDuration({ kind: 'days', days: 1 }, copies.it)).toBe('1 giorno')
    expect(formatDuration({ kind: 'days', days: 3 }, copies.it)).toBe('3 giorni')
    expect(formatDuration({ kind: 'afternoon' }, copies.de)).toBe(copies.de.duration.afternoon)
  })
})

describe('voucherText, typed', () => {
  it('gives each rental line as quantity, bike and duration, without a price', () => {
    const text = voucherText(spec(), copies.it)
    expect(text.rental).toEqual([{ quantity: 2, name: 'eMTB Front', duration: '1 giorno' }])
    expect(JSON.stringify(text.rental)).not.toContain('€')
    expect(text.amount).toBeUndefined()
    expect(text.blankRental).toBeUndefined()
    expect(text.note).toBe(copies.it.rental_note)
  })

  it('formats the amount for the voucher language', () => {
    expect(voucherText(spec({ kind: 'amount', items: [], amountCents: 7000 }), copies.it).amount?.value).toBe('70 €')
    expect(voucherText(spec({ kind: 'amount', items: [], amountCents: 7000, language: 'en' }), copies.en).amount?.value).toBe('€70')
    expect(voucherText(spec({ kind: 'amount', items: [], amountCents: 7050 }), copies.it).amount?.value).toBe('70,50 €')
    expect(voucherText(spec({ kind: 'amount', items: [], amountCents: 7000 }), copies.it).note).toBe(copies.it.amount_note)
  })

  it('writes the expiry as a European date and leaves it out when switched off', () => {
    expect(voucherText(spec(), copies.it).expiresOn).toEqual({ label: copies.it.valid_until, value: '15/12/2027' })
    expect(voucherText(spec({ language: 'en' }), copies.en).expiresOn?.value).toBe('15/12/2027')
    expect(voucherText(spec({ language: 'de' }), copies.de).expiresOn?.value).toBe('15.12.2027')
    expect(voucherText(spec({ visible: { ...DEFAULT_VISIBILITY, expiresOn: false } }), copies.it).expiresOn).toBeUndefined()
  })

  it('leaves out an empty field instead of printing its label', () => {
    const text = voucherText(spec({ recipient: '  ', message: null, expiresOn: null }), copies.it)
    expect(text.recipient).toBeUndefined()
    expect(text.message).toBeUndefined()
    expect(text.expiresOn).toBeUndefined()
  })

  it('labels the people', () => {
    const text = voucherText(spec(), copies.it)
    expect(text.recipient).toEqual({ label: copies.it.for, value: 'Marco' })
    expect(text.from).toEqual({ label: copies.it.from, value: 'Mamma e papà' })
  })

  it('prints a preset message in the voucher language, or the free text as written', () => {
    expect(voucherText(spec({ language: 'de' }), copies.de).message).toBe(copies.de.presets.birthday)
    expect(voucherText(spec({ message: { text: 'Divertiti!' } }), copies.it).message).toBe('Divertiti!')
  })

  it('leaves the issue date blank, for Kevin to write by hand', () => {
    const text = voucherText(spec({ visible: { ...DEFAULT_VISIBILITY, issuedOn: true } }), copies.it)
    expect(text.issuedOn).toEqual({ label: copies.it.issued_on, value: null })
  })

  it('prints the shop contacts, never the Gmail address', () => {
    const text = voucherText(spec(), copies.it)
    expect(text.contacts).toEqual(BUSINESS_CONTACT)
    expect(JSON.stringify(text)).not.toContain('gmail')
  })
})

describe('voucherText, handwritten', () => {
  it('prints a switched-off field not at all, not even its label', () => {
    const text = voucherText(spec({ fill: 'handwritten', visible: { ...DEFAULT_VISIBILITY, recipient: false } }), copies.it)
    expect(text.recipient).toBeUndefined()
    expect(text.from).toEqual({ label: copies.it.from, value: null })
  })

  it('gives blank rental lines and ignores the typed values', () => {
    const text = voucherText(spec({ fill: 'handwritten' }), copies.it)
    expect(text.rental).toBeUndefined()
    const { bikes, type, duration } = copies.it.handwritten
    expect(text.blankRental).toEqual({ lines: 2, bikes, type, duration })
    expect(text.recipient).toEqual({ label: copies.it.for, value: null })
    expect(JSON.stringify(text)).not.toContain('eMTB Front')
  })

  it('gives a blank value for an amount voucher', () => {
    const text = voucherText(spec({ kind: 'amount', items: [], amountCents: 7000, fill: 'handwritten' }), copies.it)
    expect(text.amount).toEqual({ label: copies.it.handwritten.value, value: null })
  })

  it('leaves a blank expiry line even without a date', () => {
    expect(voucherText(spec({ fill: 'handwritten', expiresOn: null }), copies.it).expiresOn).toEqual({ label: copies.it.valid_until, value: null })
  })

  it('prints no message', () => {
    expect(voucherText(spec({ fill: 'handwritten' }), copies.it).message).toBeUndefined()
  })
})

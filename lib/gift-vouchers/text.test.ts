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
  it('writes each rental line out in full, without a price', () => {
    const text = voucherText(spec(), copies.it)
    expect(text.items).toEqual(['2 × eMTB Front · 1 giorno'])
    expect(text.items!.join(' ')).not.toContain('€')
    expect(text.amount).toBeUndefined()
  })

  it('formats the amount for the voucher language', () => {
    expect(voucherText(spec({ kind: 'amount', items: [], amountCents: 7000 }), copies.it).amount).toBe('70 €')
    expect(voucherText(spec({ kind: 'amount', items: [], amountCents: 7000, language: 'en' }), copies.en).amount).toBe('€70')
    expect(voucherText(spec({ kind: 'amount', items: [], amountCents: 7050 }), copies.it).amount).toBe('70,50 €')
  })

  it('writes the expiry as a European date and leaves it out when switched off', () => {
    expect(voucherText(spec(), copies.it).expiresOn).toContain('15/12/2027')
    expect(voucherText(spec({ language: 'en' }), copies.en).expiresOn).toContain('15/12/2027')
    expect(voucherText(spec({ visible: { ...DEFAULT_VISIBILITY, expiresOn: false } }), copies.it).expiresOn).toBeUndefined()
  })

  it('leaves out an empty field instead of printing its label', () => {
    const text = voucherText(spec({ recipient: '  ', message: null }), copies.it)
    expect(text.recipient).toBeUndefined()
    expect(text.message).toBeUndefined()
  })

  it('prints a preset message in the voucher language, or the free text as written', () => {
    expect(voucherText(spec({ language: 'de' }), copies.de).message).toBe(copies.de.presets.birthday)
    expect(voucherText(spec({ message: { text: 'Divertiti!' } }), copies.it).message).toBe('Divertiti!')
  })

  it('prints only a blank line for the issue date, which Kevin writes by hand', () => {
    const text = voucherText(spec({ visible: { ...DEFAULT_VISIBILITY, issuedOn: true } }), copies.it)
    expect(text.issuedOn).toMatch(/^Data di rilascio _+$/)
  })

  it('prints the shop contacts, never the Gmail address', () => {
    const text = voucherText(spec(), copies.it)
    expect(text.contacts).toContain(BUSINESS_CONTACT.email)
    expect(JSON.stringify(text)).not.toContain('gmail')
  })
})

describe('voucherText, handwritten', () => {
  it('prints a switched-off field not at all, not even its label', () => {
    const text = voucherText(spec({ fill: 'handwritten', visible: { ...DEFAULT_VISIBILITY, recipient: false } }), copies.it)
    expect(text.recipient).toBeUndefined()
    expect(text.from).toMatch(/^Da parte di _+$/)
  })

  it('prints blank rental lines and ignores the typed values', () => {
    const text = voucherText(spec({ fill: 'handwritten' }), copies.it)
    expect(text.items!.length).toBeGreaterThan(0)
    for (const line of text.items!) {
      expect(line).toContain(copies.it.handwritten.bikes)
      expect(line).toContain(copies.it.handwritten.type)
      expect(line).toContain(copies.it.handwritten.duration)
      expect(line).toContain('____')
      expect(line).not.toContain('eMTB Front')
    }
    expect(text.recipient).not.toContain('Marco')
  })

  it('prints a blank value line for an amount voucher', () => {
    const text = voucherText(spec({ kind: 'amount', items: [], amountCents: null, fill: 'handwritten' }), copies.it)
    expect(text.amount).toMatch(/^Valore € _+$/)
  })
})

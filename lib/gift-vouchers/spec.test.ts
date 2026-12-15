import { describe, it, expect } from 'vitest'
import {
  rentalDurations,
  isDurationAllowed,
  defaultExpiresOn,
  giftVoucherSpecSchema,
  DEFAULT_VISIBILITY,
  type CategoryOption,
  type GiftVoucherSpec,
} from './spec'

const front: CategoryOption = { id: 'front', name: 'eMTB Front', maxRentalDays: 7, hasAfternoon: true }
const fullAlu: CategoryOption = { id: 'alu', name: 'eMTB Full • Alu', maxRentalDays: 5, hasAfternoon: false }

function spec(overrides: Partial<GiftVoucherSpec> = {}): GiftVoucherSpec {
  return {
    kind: 'rental',
    items: [{ categoryId: front.id, categoryName: front.name, quantity: 2, duration: { kind: 'days', days: 1 } }],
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

describe('rentalDurations', () => {
  it('offers the afternoon first, then one day up to the category maximum', () => {
    const durations = rentalDurations(front)
    expect(durations).toHaveLength(8)
    expect(durations[0]).toEqual({ kind: 'afternoon' })
    expect(durations.at(-1)).toEqual({ kind: 'days', days: 7 })
  })

  it('leaves out the afternoon where the price list has none', () => {
    const durations = rentalDurations(fullAlu)
    expect(durations).toHaveLength(5)
    expect(durations.some((d) => d.kind === 'afternoon')).toBe(false)
  })
})

describe('isDurationAllowed', () => {
  // A duration left over from the category picked before must not survive the switch.
  it('rejects days beyond the category maximum', () => {
    expect(isDurationAllowed(fullAlu, { kind: 'days', days: 7 })).toBe(false)
    expect(isDurationAllowed(fullAlu, { kind: 'days', days: 5 })).toBe(true)
  })

  it('rejects the afternoon for a category without it', () => {
    expect(isDurationAllowed(fullAlu, { kind: 'afternoon' })).toBe(false)
    expect(isDurationAllowed(front, { kind: 'afternoon' })).toBe(true)
  })
})

describe('defaultExpiresOn', () => {
  it('is one year from today in Rome, even when UTC is still on the day before', () => {
    expect(defaultExpiresOn(new Date('2026-12-31T23:30:00Z'))).toBe('2028-01-01')
  })

  it('is one year from today on an ordinary day', () => {
    expect(defaultExpiresOn(new Date('2026-06-15T10:00:00Z'))).toBe('2027-06-15')
  })
})

describe('DEFAULT_VISIBILITY', () => {
  it('prints every field except the issue date, which Kevin writes by hand', () => {
    expect(DEFAULT_VISIBILITY).toEqual({
      recipient: true, from: true, message: true, expiresOn: true, issuedOn: false, stamp: true, contacts: true,
    })
  })
})

describe('giftVoucherSpecSchema', () => {
  it('accepts a rental voucher', () => {
    expect(giftVoucherSpecSchema.safeParse(spec()).success).toBe(true)
  })

  it('rejects a rental voucher without items', () => {
    expect(giftVoucherSpecSchema.safeParse(spec({ items: [] })).success).toBe(false)
  })

  it('accepts a typed 70 € voucher', () => {
    expect(giftVoucherSpecSchema.safeParse(spec({ kind: 'amount', items: [], amountCents: 7000 })).success).toBe(true)
  })

  it('rejects a typed amount voucher without an amount', () => {
    expect(giftVoucherSpecSchema.safeParse(spec({ kind: 'amount', items: [], amountCents: null })).success).toBe(false)
  })

  it('accepts a handwritten amount voucher without an amount', () => {
    expect(
      giftVoucherSpecSchema.safeParse(spec({ kind: 'amount', items: [], amountCents: null, fill: 'handwritten' })).success,
    ).toBe(true)
  })

  it('rejects an amount above 2,000 € or below 5 €', () => {
    expect(giftVoucherSpecSchema.safeParse(spec({ kind: 'amount', items: [], amountCents: 200001 })).success).toBe(false)
    expect(giftVoucherSpecSchema.safeParse(spec({ kind: 'amount', items: [], amountCents: 499 })).success).toBe(false)
  })

  it('rejects a recipient longer than 40 characters', () => {
    expect(giftVoucherSpecSchema.safeParse(spec({ recipient: 'x'.repeat(41) })).success).toBe(false)
  })

  it('rejects a free message longer than 140 characters', () => {
    expect(giftVoucherSpecSchema.safeParse(spec({ message: { text: 'x'.repeat(141) } })).success).toBe(false)
  })

  it('rejects more than 10 bikes on one line', () => {
    const items = [{ categoryId: 'front', categoryName: 'eMTB Front', quantity: 11, duration: { kind: 'days' as const, days: 1 } }]
    expect(giftVoucherSpecSchema.safeParse(spec({ items })).success).toBe(false)
  })

  it('rejects an expiry that is not a calendar date', () => {
    expect(giftVoucherSpecSchema.safeParse(spec({ expiresOn: '15/12/2027' })).success).toBe(false)
  })
})

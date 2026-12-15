import { describe, it, expect } from 'vitest'
import { initialForm, formToSpec, withCategory, newItem, type VoucherForm } from './form'
import { giftVoucherSpecSchema, type CategoryOption } from './spec'

const front: CategoryOption = { id: 'front', name: 'eMTB Front', maxRentalDays: 7, hasAfternoon: true }
const full: CategoryOption = { id: 'full', name: 'eMTB Full • Alu', maxRentalDays: 5, hasAfternoon: false }
const categories = [front, full]

// 00:30 on 1 January 2027 in Rome (UTC+1 in winter), still 31 December 2026 in UTC.
const NEW_YEARS_EVE = new Date('2026-12-31T23:30:00Z')

function form(overrides: Partial<VoucherForm> = {}): VoucherForm {
  return { ...initialForm(NEW_YEARS_EVE, categories), ...overrides }
}

describe('initialForm', () => {
  it('starts as a one-line rental of the first category: a white ticket postcard with corner marks, one copy, in Italian', () => {
    const start = initialForm(NEW_YEARS_EVE, categories)
    expect(start.kind).toBe('rental')
    expect(start.items).toHaveLength(1)
    expect(start.items[0]).toMatchObject({ categoryId: 'front', quantity: 1, duration: { kind: 'days', days: 1 } })
    expect(start).toMatchObject({ format: 'postcard', design: 'ticket', gradient: false, cut: 'marks', copies: 1, language: 'it', fill: 'typed' })
  })

  it('expires a year after the day in Rome, not in UTC', () => {
    expect(initialForm(NEW_YEARS_EVE, categories).expiresOn).toBe('2028-01-01')
  })

  it('starts with no line when there are no categories', () => {
    expect(initialForm(NEW_YEARS_EVE, []).items).toEqual([])
  })
})

describe('withCategory', () => {
  it('puts a duration the new category does not offer back to one day', () => {
    const afternoon = { ...newItem(front), duration: { kind: 'afternoon' as const } }
    expect(withCategory(afternoon, full).duration).toEqual({ kind: 'days', days: 1 })
    const sixDays = { ...newItem(front), duration: { kind: 'days' as const, days: 6 } }
    expect(withCategory(sixDays, full).duration).toEqual({ kind: 'days', days: 1 })
  })

  it('keeps a duration the new category still offers', () => {
    const threeDays = { ...newItem(front), duration: { kind: 'days' as const, days: 3 } }
    expect(withCategory(threeDays, full)).toMatchObject({ categoryId: 'full', duration: { kind: 'days', days: 3 } })
  })
})

describe('formToSpec', () => {
  it('turns a rental form into a valid spec with the category names', () => {
    const spec = formToSpec(form({ items: [{ ...newItem(front), quantity: 2 }] }), categories)
    expect(giftVoucherSpecSchema.safeParse(spec).success).toBe(true)
    expect(spec.items).toEqual([{ categoryId: 'front', categoryName: 'eMTB Front', quantity: 2, duration: { kind: 'days', days: 1 } }])
    expect(spec.amountCents).toBeNull()
  })

  it('reads the amount in euros as whole cents', () => {
    expect(formToSpec(form({ kind: 'amount', amountText: '70' }), categories).amountCents).toBe(7000)
    expect(formToSpec(form({ kind: 'amount', amountText: '70.5' }), categories).amountCents).toBe(7050)
    expect(formToSpec(form({ kind: 'amount', amountText: '' }), categories).amountCents).toBeNull()
    expect(formToSpec(form({ kind: 'amount', amountText: 'abc' }), categories).amountCents).toBeNull()
  })

  it('rejects an amount outside 5–2000 euros', () => {
    expect(giftVoucherSpecSchema.safeParse(formToSpec(form({ kind: 'amount', amountText: '4.99' }), categories)).success).toBe(false)
    expect(giftVoucherSpecSchema.safeParse(formToSpec(form({ kind: 'amount', amountText: '2000.01' }), categories)).success).toBe(false)
  })

  it('maps the message choice', () => {
    expect(formToSpec(form({ messageMode: 'none' }), categories).message).toBeNull()
    expect(formToSpec(form({ messageMode: 'preset', preset: 'christmas' }), categories).message).toEqual({ preset: 'christmas' })
    expect(formToSpec(form({ messageMode: 'custom', customText: '  Ciao!  ' }), categories).message).toEqual({ text: 'Ciao!' })
    expect(formToSpec(form({ messageMode: 'custom', customText: '   ' }), categories).message).toBeNull()
  })

  it('drops a line whose category no longer exists', () => {
    const spec = formToSpec(form({ items: [{ ...newItem(front), categoryId: 'gone' }] }), categories)
    expect(spec.items).toEqual([])
  })

  it('trims names and turns an empty expiry into none', () => {
    const spec = formToSpec(form({ recipient: '  Marco ', from: ' ', expiresOn: '' }), categories)
    expect(spec).toMatchObject({ recipient: 'Marco', from: '', expiresOn: null })
  })

  it('is valid by hand with every value missing', () => {
    const spec = formToSpec(form({ fill: 'handwritten', items: [], kind: 'rental' }), categories)
    expect(giftVoucherSpecSchema.safeParse(spec).success).toBe(true)
    const amount = formToSpec(form({ fill: 'handwritten', kind: 'amount', amountText: '' }), categories)
    expect(giftVoucherSpecSchema.safeParse(amount).success).toBe(true)
  })
})

describe('amount out of range', () => {
  it('says so in euros, not in the cents the schema counts', () => {
    for (const amountText of ['4.99', '2000.01']) {
      const result = giftVoucherSpecSchema.safeParse(formToSpec(form({ kind: 'amount', amountText }), categories))
      expect(result.success).toBe(false)
      expect(result.error?.issues[0]?.message).toBe('The amount must be between 5 and 2,000 €')
    }
  })
})

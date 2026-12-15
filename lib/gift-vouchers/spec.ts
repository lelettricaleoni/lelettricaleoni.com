import { z } from 'zod'
import { TZDate } from '@date-fns/tz'
import { addYears, format } from 'date-fns'

/**
 * What a gift voucher says, independent of how it is drawn or where it is kept.
 *
 * Today the admin panel only prints vouchers. The same schema is meant to validate a voucher that a Server
 * Action saves, or one a customer buys online, so it stays free of anything about the panel or the PDF.
 */

export const VOUCHER_LANGUAGES = ['it', 'en', 'de'] as const
export type VoucherLanguage = (typeof VOUCHER_LANGUAGES)[number]

export const PRESET_MESSAGES = ['birthday', 'christmas', 'anniversary', 'thanks', 'enjoy'] as const
export type PresetMessage = (typeof PRESET_MESSAGES)[number]

export const FIELD_KEYS = ['recipient', 'from', 'message', 'expiresOn', 'issuedOn', 'stamp', 'contacts'] as const
export type FieldKey = (typeof FIELD_KEYS)[number]

/** Every field is printed by default except the issue date, which Kevin writes by hand when he wants it. */
export const DEFAULT_VISIBILITY: Record<FieldKey, boolean> = {
  recipient: true, from: true, message: true, expiresOn: true, issuedOn: false, stamp: true, contacts: true,
}

export const MAX_BIKES_PER_LINE = 10
export const MIN_AMOUNT_CENTS = 500
export const MAX_AMOUNT_CENTS = 200_000
const AMOUNT_RANGE = 'The amount must be between 5 and 2,000 €'

const rentalDurationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('afternoon') }),
  z.object({ kind: z.literal('days'), days: z.int().min(1).max(30) }),
])
export type RentalDuration = z.infer<typeof rentalDurationSchema>

const rentalItemSchema = z.object({
  categoryId: z.string().min(1),
  categoryName: z.string().min(1).max(60),
  quantity: z.int().min(1).max(MAX_BIKES_PER_LINE),
  duration: rentalDurationSchema,
})
export type RentalItem = z.infer<typeof rentalItemSchema>

export const giftVoucherSpecSchema = z
  .object({
    kind: z.enum(['rental', 'amount']),
    items: z.array(rentalItemSchema).max(6),
    // The bounds are in cents; the message is in euros, as the person typed them.
    amountCents: z.int().min(MIN_AMOUNT_CENTS, AMOUNT_RANGE).max(MAX_AMOUNT_CENTS, AMOUNT_RANGE).nullable(),
    recipient: z.string().max(40),
    from: z.string().max(40),
    message: z.union([z.object({ preset: z.enum(PRESET_MESSAGES) }), z.object({ text: z.string().max(140) })]).nullable(),
    expiresOn: z.iso.date().nullable(),
    language: z.enum(VOUCHER_LANGUAGES),
    fill: z.enum(['typed', 'handwritten']),
    visible: z.object(Object.fromEntries(FIELD_KEYS.map((key) => [key, z.boolean()])) as Record<FieldKey, z.ZodBoolean>),
  })
  .refine((spec) => spec.kind !== 'rental' || spec.fill === 'handwritten' || spec.items.length > 0, {
    message: 'A rental voucher needs at least one line', path: ['items'],
  })
  .refine((spec) => spec.kind !== 'amount' || spec.fill === 'handwritten' || spec.amountCents !== null, {
    message: 'An amount voucher needs an amount', path: ['amountCents'],
  })
export type GiftVoucherSpec = z.infer<typeof giftVoucherSpecSchema>

/** A rental category as the voucher form needs it, read from bike_categories. */
export type CategoryOption = { id: string; name: string; maxRentalDays: number; hasAfternoon: boolean }

/** The afternoon slot where the price list has one, then one day up to the category's maximum. */
export function rentalDurations(category: Pick<CategoryOption, 'maxRentalDays' | 'hasAfternoon'>): RentalDuration[] {
  const days = Array.from({ length: category.maxRentalDays }, (_, i): RentalDuration => ({ kind: 'days', days: i + 1 }))
  return category.hasAfternoon ? [{ kind: 'afternoon' }, ...days] : days
}

export function isDurationAllowed(category: Pick<CategoryOption, 'maxRentalDays' | 'hasAfternoon'>, duration: RentalDuration): boolean {
  return duration.kind === 'afternoon' ? category.hasAfternoon : duration.days <= category.maxRentalDays
}

/** One year from today, where "today" is the shop's day in Rome, not the server's in UTC. */
export function defaultExpiresOn(now: Date): string {
  return format(addYears(new TZDate(now, 'Europe/Rome'), 1), 'yyyy-MM-dd')
}

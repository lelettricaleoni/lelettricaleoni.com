import { redirect } from 'next/navigation'
import { asc } from 'drizzle-orm'
import { getAdminUser } from '@/lib/supabase/server'
import { db, bikeCategories } from '@/lib/db'
import { GiftVoucherBuilder } from '@/components/admin/gift-voucher-builder'
import type { CategoryOption, VoucherLanguage } from '@/lib/gift-vouchers/spec'
import type { VoucherCopy } from '@/lib/gift-vouchers/text'
import it from '@/messages/it.json'
import en from '@/messages/en.json'
import de from '@/messages/de.json'

// Read live: a category added in Bike options should be offered at once.
export const instant = false

const COPIES: Record<VoucherLanguage, VoucherCopy> = { it: it.gift_voucher, en: en.gift_voucher, de: de.gift_voucher }

export default async function GiftVouchersPage() {
  const user = await getAdminUser()
  if (!user) redirect('/manage/login')

  const rows = await db
    .select({ id: bikeCategories.id, name: bikeCategories.name, maxRentalDays: bikeCategories.maxRentalDays, afternoonPrice: bikeCategories.afternoonPrice })
    .from(bikeCategories)
    .orderBy(asc(bikeCategories.displayOrder), asc(bikeCategories.name))
  const categories: CategoryOption[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    // The voucher schema accepts up to 30 days; the price list never goes past 7.
    maxRentalDays: Math.min(Math.max(row.maxRentalDays, 1), 30),
    hasAfternoon: row.afternoonPrice !== null,
  }))
  return <GiftVoucherBuilder categories={categories} copies={COPIES} />
}

'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, Download, Loader2, Plus, Printer, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { GiftVoucherPrintGuide } from '@/components/admin/gift-voucher-print-guide'
import { dayToDate, isoDay } from '@/lib/dates'
import { formToSpec, initialForm, newItem, withCategory, type FormItem, type VoucherForm } from '@/lib/gift-vouchers/form'
import { FORMATS, MAX_COPIES, pageSizeMm, type VoucherFormat } from '@/lib/gift-vouchers/layout'
import {
  MAX_BIKES_PER_LINE, PRESET_MESSAGES, giftVoucherSpecSchema, rentalDurations,
  type CategoryOption, type FieldKey, type PresetMessage, type RentalDuration, type VoucherLanguage,
} from '@/lib/gift-vouchers/spec'
import { formatDuration, type VoucherCopy } from '@/lib/gift-vouchers/text'
import { renderVoucherBlob } from '@/lib/gift-vouchers/pdf-client'

const MAX_LINES = 6
const PREVIEW_DELAY_MS = 400
const LANGUAGES: { value: VoucherLanguage; label: string }[] = [
  { value: 'it', label: 'Italiano' }, { value: 'en', label: 'English' }, { value: 'de', label: 'Deutsch' },
]
const PRESET_LABELS: Record<PresetMessage, string> = {
  birthday: 'Birthday', christmas: 'Christmas', anniversary: 'Anniversary', thanks: 'Thank you', enjoy: 'Enjoy Lake Garda',
}

const durationKey = (duration: RentalDuration) => (duration.kind === 'afternoon' ? 'afternoon' : `days-${duration.days}`)
const durationFromKey = (key: string): RentalDuration =>
  key === 'afternoon' ? { kind: 'afternoon' } : { kind: 'days', days: Number(key.slice('days-'.length)) }

const displayDate = (day: string) => day.split('-').reverse().join('/')

type Preview = { status: 'idle' | 'rendering' | 'ready' | 'error'; url: string | null; message?: string }

export function GiftVoucherBuilder({ categories, copies: texts }: { categories: CategoryOption[]; copies: Record<VoucherLanguage, VoucherCopy> }) {
  const [form, setForm] = useState<VoucherForm>(() => initialForm(new Date(), categories))
  const [preview, setPreview] = useState<Preview>({ status: 'idle', url: null })
  const frame = useRef<HTMLIFrameElement>(null)
  const update = (patch: Partial<VoucherForm>) => setForm((current) => ({ ...current, ...patch }))
  const setVisible = (key: FieldKey, on: boolean) => setForm((current) => ({ ...current, visible: { ...current.visible, [key]: on } }))
  const setItem = (key: string, change: (item: FormItem) => FormItem) =>
    setForm((current) => ({ ...current, items: current.items.map((item) => (item.key === key ? change(item) : item)) }))

  const byId = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories])
  const spec = useMemo(() => formToSpec(form, categories), [form, categories])
  const parsed = giftVoucherSpecSchema.safeParse(spec)
  const problem = parsed.success ? null : parsed.error.issues[0]?.message ?? 'Check the form'
  const handwritten = form.fill === 'handwritten'
  const copy = texts[form.language]
  const perSheet = FORMATS[form.format].slots.length
  const sheets = Math.ceil(form.copies / perSheet)
  // The PDF is redrawn only when something printed changes.
  const renderKey = JSON.stringify({ spec, format: form.format, style: form.style, copies: form.copies })

  useEffect(() => {
    if (!parsed.success) return
    let cancelled = false
    let url: string | null = null
    const timer = window.setTimeout(async () => {
      setPreview((current) => ({ ...current, status: 'rendering' }))
      try {
        const blob = await renderVoucherBlob({ spec: parsed.data, copy, format: form.format, style: form.style, copies: form.copies })
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPreview({ status: 'ready', url })
      } catch (error) {
        if (!cancelled) setPreview((current) => ({ ...current, status: 'error', message: error instanceof Error ? error.message : String(error) }))
      }
    }, PREVIEW_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      // The next preview replaces this one; the iframe keeps showing it until then.
      if (url) {
        const stale = url
        window.setTimeout(() => URL.revokeObjectURL(stale), 5_000)
      }
    }
    // renderKey stands for everything the PDF is drawn from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderKey])

  const fileName = `gift-voucher-${form.kind}-${form.format}.pdf`
  const ready = preview.status === 'ready' && preview.url !== null && !problem
  const page = pageSizeMm(form.format)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1e3a5f]">Gift vouchers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fill in a voucher, or print blank ones to fill in by hand, then stamp and sign them in the shop. Nothing here is saved.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Section title="Voucher">
            <Tabs value={form.kind} onValueChange={(value) => update({ kind: value as VoucherForm['kind'] })}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="rental">Bike rental</TabsTrigger>
                <TabsTrigger value="amount">Amount in €</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="space-y-1">
              <Label>Filled in</Label>
              <ToggleGroup type="single" variant="outline" className="justify-start" value={form.fill}
                onValueChange={(value) => value && update({ fill: value as VoucherForm['fill'] })}>
                <ToggleGroupItem value="typed">Here, before printing</ToggleGroupItem>
                <ToggleGroupItem value="handwritten">By hand</ToggleGroupItem>
              </ToggleGroup>
              {handwritten && <p className="text-xs text-muted-foreground">Every printed field gets a blank line to write on; what is typed below is ignored.</p>}
            </div>

            {form.kind === 'rental' ? (
              <div className="space-y-2">
                <Label>Bikes</Label>
                {categories.length === 0 && <p className="text-sm text-muted-foreground">There are no bike categories yet: add them in Bike options.</p>}
                {form.items.map((item) => {
                  const category = byId.get(item.categoryId)
                  return (
                    <div key={item.key} className="flex items-center gap-2">
                      <Input aria-label="Number of bikes" type="number" min={1} max={MAX_BIKES_PER_LINE} className="w-16" disabled={handwritten}
                        value={item.quantity}
                        onChange={(event) => {
                          const quantity = Math.min(MAX_BIKES_PER_LINE, Math.max(1, Math.trunc(Number(event.target.value)) || 1))
                          setItem(item.key, (current) => ({ ...current, quantity }))
                        }} />
                      <span className="text-sm text-muted-foreground">×</span>
                      <Select value={item.categoryId} disabled={handwritten}
                        onValueChange={(id) => { const next = byId.get(id); if (next) setItem(item.key, (current) => withCategory(current, next)) }}>
                        <SelectTrigger aria-label="Category" className="min-w-0 flex-1"><SelectValue placeholder="Category" /></SelectTrigger>
                        <SelectContent>
                          {categories.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Select value={durationKey(item.duration)} disabled={handwritten || !category}
                        onValueChange={(key) => setItem(item.key, (current) => ({ ...current, duration: durationFromKey(key) }))}>
                        <SelectTrigger aria-label="Duration" className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {category && rentalDurations(category).map((duration) => (
                            <SelectItem key={durationKey(duration)} value={durationKey(duration)}>{formatDuration(duration, texts.en)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove this line" disabled={handwritten || form.items.length === 1}
                        onClick={() => update({ items: form.items.filter((other) => other.key !== item.key) })}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  )
                })}
                {categories.length > 0 && (
                  <Button type="button" variant="outline" size="sm" disabled={handwritten || form.items.length >= MAX_LINES}
                    onClick={() => update({ items: [...form.items, newItem(categories[0])] })}>
                    <Plus className="size-4" /> Add a line
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <Label htmlFor="voucher-amount">Amount (€)</Label>
                <Input id="voucher-amount" type="number" inputMode="decimal" min={5} max={2000} step="0.01" className="w-40" disabled={handwritten}
                  value={form.amountText} onChange={(event) => update({ amountText: event.target.value })} />
                <p className="text-xs text-muted-foreground">Between 5 and 2,000 €.</p>
              </div>
            )}
          </Section>

          <Section title="What to print" hint="Switch a field off to leave it out of the voucher.">
            <Field label="For" field="recipient" form={form} onToggle={setVisible}>
              <Input aria-label="For" maxLength={40} placeholder="Who receives it" disabled={handwritten}
                value={form.recipient} onChange={(event) => update({ recipient: event.target.value })} />
            </Field>
            <Field label="From" field="from" form={form} onToggle={setVisible}>
              <Input aria-label="From" maxLength={40} placeholder="Who gives it" disabled={handwritten}
                value={form.from} onChange={(event) => update({ from: event.target.value })} />
            </Field>
            <Field label="Message" field="message" form={form} onToggle={setVisible}
              note={handwritten ? 'Not printed on vouchers filled in by hand.' : undefined}>
              <Select disabled={handwritten}
                value={form.messageMode === 'preset' ? form.preset : form.messageMode}
                onValueChange={(value) => {
                  if (value === 'none' || value === 'custom') update({ messageMode: value })
                  else update({ messageMode: 'preset', preset: value as PresetMessage })
                }}>
                <SelectTrigger aria-label="Message"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No message</SelectItem>
                  {PRESET_MESSAGES.map((preset) => (
                    <SelectItem key={preset} value={preset}>{PRESET_LABELS[preset]} — {copy.presets[preset]}</SelectItem>
                  ))}
                  <SelectItem value="custom">Write my own…</SelectItem>
                </SelectContent>
              </Select>
              {form.messageMode === 'custom' && (
                <Textarea aria-label="Your message" maxLength={140} rows={2} className="mt-2" disabled={handwritten}
                  placeholder="Up to 140 characters" value={form.customText} onChange={(event) => update({ customText: event.target.value })} />
              )}
            </Field>
            <Field label="Valid until" field="expiresOn" form={form} onToggle={setVisible}>
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className="w-44 justify-start font-normal" disabled={handwritten}>
                    <CalendarDays className="size-4" /> {form.expiresOn ? displayDate(form.expiresOn) : 'Pick a date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={form.expiresOn ? dayToDate(form.expiresOn) : undefined}
                    defaultMonth={form.expiresOn ? dayToDate(form.expiresOn) : undefined}
                    onSelect={(date) => date && update({ expiresOn: isoDay(date) })} />
                </PopoverContent>
              </Popover>
            </Field>
            <Field label="Issue date" field="issuedOn" form={form} onToggle={setVisible} note="Printed as a blank line: you write the date when you hand it over." />
            <Field label="Stamp and signature" field="stamp" form={form} onToggle={setVisible} note="An empty box with its label." />
            <Field label="Shop contacts" field="contacts" form={form} onToggle={setVisible} note="Address, phone, website and email, on the dark strip at the bottom." />
          </Section>

          <Section title="Print">
            <div className="space-y-1">
              <Label>Language of the voucher</Label>
              <ToggleGroup type="single" variant="outline" className="justify-start" value={form.language}
                onValueChange={(value) => value && update({ language: value as VoucherLanguage })}>
                {LANGUAGES.map(({ value, label }) => <ToggleGroupItem key={value} value={value}>{label}</ToggleGroupItem>)}
              </ToggleGroup>
            </div>
            <div className="space-y-1">
              <Label>Size</Label>
              <ToggleGroup type="single" variant="outline" className="flex-wrap justify-start" value={form.format}
                onValueChange={(value) => value && update({ format: value as VoucherFormat })}>
                {(Object.keys(FORMATS) as VoucherFormat[]).map((format) => (
                  <ToggleGroupItem key={format} value={format}>{FORMATS[format].label}</ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="space-y-1">
              <Label>Style</Label>
              <ToggleGroup type="single" variant="outline" className="justify-start" value={form.style}
                onValueChange={(value) => value && update({ style: value as VoucherForm['style'] })}>
                <ToggleGroupItem value="classic">Classic (white)</ToggleGroupItem>
                <ToggleGroupItem value="full">Full (colour)</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="space-y-1">
              <Label htmlFor="voucher-copies">Copies</Label>
              <div className="flex items-center gap-3">
                <Input id="voucher-copies" type="number" min={1} max={MAX_COPIES} className="w-20" value={form.copies}
                  onChange={(event) => update({ copies: Math.min(MAX_COPIES, Math.max(1, Math.trunc(Number(event.target.value)) || 1)) })} />
                <span className="text-sm text-muted-foreground">
                  {sheets} A4 {sheets === 1 ? 'sheet' : 'sheets'}, {perSheet} per sheet
                </span>
              </div>
            </div>
          </Section>
        </div>

        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={!ready} onClick={() => frame.current?.contentWindow?.print()}>
              <Printer className="size-4" /> Print
            </Button>
            <Button type="button" variant="outline" disabled={!ready} asChild={ready}>
              {ready ? <a href={preview.url!} download={fileName}><Download className="size-4" /> Download PDF</a> : <span><Download className="size-4" /> Download PDF</span>}
            </Button>
            <span className="text-sm text-muted-foreground" role="status">
              {problem ? problem : preview.status === 'rendering' ? <><Loader2 className="mr-1 inline size-4 animate-spin" />Updating the preview…</>
                : preview.status === 'error' ? `The preview failed: ${preview.message}` : null}
            </span>
          </div>
          <div className="overflow-hidden rounded-lg border bg-neutral-100" style={{ aspectRatio: `${page.w} / ${page.h}`, maxHeight: '80vh' }}>
            {preview.url ? (
              <iframe ref={frame} src={`${preview.url}#toolbar=0&view=Fit`} title="Voucher preview" className="size-full" />
            ) : (
              <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                {problem ?? 'Preparing the preview…'}
              </div>
            )}
          </div>
          <GiftVoucherPrintGuide format={form.format} copies={form.copies} />
        </div>
      </div>
    </div>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border bg-white p-4">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Field({ label, field, form, onToggle, note, children }: {
  label: string
  field: FieldKey
  form: VoucherForm
  onToggle: (field: FieldKey, on: boolean) => void
  note?: string
  children?: ReactNode
}) {
  const on = form.visible[field]
  const id = `voucher-print-${field}`
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className={on ? undefined : 'text-muted-foreground'}>{label}</Label>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {on ? 'Printed' : 'Not printed'}
          <Switch id={id} checked={on} onCheckedChange={(checked) => onToggle(field, checked)} />
        </div>
      </div>
      {on && children}
      {on && note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

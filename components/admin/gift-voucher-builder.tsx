'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Bike, CalendarDays, Download, Euro, Loader2, Minus, PenLine, Plus, Printer, Trash2, Type } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { GiftVoucherPrintGuide, SheetSketch } from '@/components/admin/gift-voucher-print-guide'
import { cn } from '@/lib/utils'
import { dayToDate, isoDay } from '@/lib/dates'
import { formToSpec, initialForm, newItem, withCategory, type FormItem, type VoucherForm } from '@/lib/gift-vouchers/form'
import { FORMATS, MAX_COPIES, type CutGuide, type VoucherFormat } from '@/lib/gift-vouchers/layout'
import {
  MAX_BIKES_PER_LINE, PRESET_MESSAGES, giftVoucherSpecSchema, rentalDurations,
  type CategoryOption, type FieldKey, type PresetMessage, type RentalDuration, type VoucherLanguage,
} from '@/lib/gift-vouchers/spec'
import { formatDuration, type VoucherCopy } from '@/lib/gift-vouchers/text'
import { renderVoucherBlob } from '@/lib/gift-vouchers/pdf-client'

const MAX_LINES = 6
const PREVIEW_DELAY_MS = 400
const BLUE = '#366DA1'
const PURPLE = '#795F91'
const LANGUAGES: { value: VoucherLanguage; label: string }[] = [
  { value: 'it', label: 'Italiano' }, { value: 'en', label: 'English' }, { value: 'de', label: 'Deutsch' },
]
const PRESET_LABELS: Record<PresetMessage, string> = {
  birthday: 'Birthday', christmas: 'Christmas', anniversary: 'Anniversary', thanks: 'Thank you', enjoy: 'Enjoy Lake Garda',
}
const FORMAT_INFO: Record<VoucherFormat, { name: string; use: string }> = {
  large: { name: 'Large', use: 'Hand it over as it is' },
  postcard: { name: 'Postcard', use: 'Fits a C6 envelope' },
  mini: { name: 'Mini', use: 'Fits a wallet' },
}
const DESIGNS: { design: VoucherForm['design']; gradient: boolean; name: string }[] = [
  { design: 'ticket', gradient: false, name: 'Ticket' },
  { design: 'ticket', gradient: true, name: 'Ticket, colour' },
  { design: 'poster', gradient: false, name: 'Poster' },
  { design: 'poster', gradient: true, name: 'Poster, colour' },
]

const durationKey = (duration: RentalDuration) => (duration.kind === 'afternoon' ? 'afternoon' : `days-${duration.days}`)
const durationFromKey = (key: string): RentalDuration =>
  key === 'afternoon' ? { kind: 'afternoon' } : { kind: 'days', days: Number(key.slice('days-'.length)) }
const displayDate = (day: string) => day.split('-').reverse().join('/')
const clampCopies = (value: number) => Math.min(MAX_COPIES, Math.max(1, Math.trunc(value) || 1))

type Preview = { status: 'idle' | 'rendering' | 'ready' | 'error'; sheetUrl: string | null; cardUrl: string | null; message?: string }

export function GiftVoucherBuilder({ categories, copies: texts }: { categories: CategoryOption[]; copies: Record<VoucherLanguage, VoucherCopy> }) {
  const [form, setForm] = useState<VoucherForm>(() => initialForm(new Date(), categories))
  const [view, setView] = useState<'card' | 'sheet'>('card')
  const [preview, setPreview] = useState<Preview>({ status: 'idle', sheetUrl: null, cardUrl: null })
  const printFrame = useRef<HTMLIFrameElement>(null)
  const shown = useRef<string[]>([])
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
  // The PDFs are redrawn only when something printed changes.
  const renderKey = JSON.stringify({ spec, format: form.format, design: form.design, gradient: form.gradient, copies: form.copies, cut: form.cut })

  useEffect(() => {
    if (!parsed.success) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      setPreview((current) => ({ ...current, status: 'rendering' }))
      try {
        const props = {
          spec: parsed.data, copy, format: form.format, style: { design: form.design, gradient: form.gradient }, copies: form.copies, cut: form.cut,
        }
        const [sheet, card] = await Promise.all([renderVoucherBlob(props, 'sheet'), renderVoucherBlob(props, 'card')])
        if (cancelled) return
        const urls = [URL.createObjectURL(sheet), URL.createObjectURL(card)]
        // The frames keep showing the old files until the new ones load: let those go a little later.
        const stale = shown.current
        window.setTimeout(() => stale.forEach((url) => URL.revokeObjectURL(url)), 5_000)
        shown.current = urls
        setPreview({ status: 'ready', sheetUrl: urls[0], cardUrl: urls[1] })
      } catch (error) {
        if (!cancelled) setPreview((current) => ({ ...current, status: 'error', message: error instanceof Error ? error.message : String(error) }))
      }
    }, PREVIEW_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // renderKey stands for everything the PDF is drawn from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderKey])

  useEffect(() => () => shown.current.forEach((url) => URL.revokeObjectURL(url)), [])

  const fileName = `gift-voucher-${form.kind}-${form.format}.pdf`
  const ready = preview.status === 'ready' && preview.sheetUrl !== null && !problem
  const shownUrl = view === 'card' ? preview.cardUrl : preview.sheetUrl
  const card = FORMATS[form.format].cardMm
  const ratio = view === 'card' ? `${card.w} / ${card.h}` : FORMATS[form.format].page === 'landscape' ? '297 / 210' : '210 / 297'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1e3a5f]">Gift vouchers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fill in a voucher, or print blank ones to fill in by hand, then stamp and sign them in the shop. Nothing here is saved.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Step number={1} title="What it gives">
            <Tiles value={form.kind} onChange={(kind) => update({ kind })} columns={2} options={[
              { value: 'rental', title: 'Bike rental', description: 'Which bikes, how many, for how long', visual: <Bike className="size-5" style={{ color: BLUE }} /> },
              { value: 'amount', title: 'An amount', description: 'A value to spend in the shop', visual: <Euro className="size-5" style={{ color: PURPLE }} /> },
            ]} />

            <Tiles value={form.fill} onChange={(fill) => update({ fill })} columns={2} size="small" options={[
              { value: 'typed', title: 'Filled in here', description: 'Printed with names and values', visual: <Type className="size-4 text-muted-foreground" /> },
              { value: 'handwritten', title: 'By hand', description: 'Blank lines to write on', visual: <PenLine className="size-4 text-muted-foreground" /> },
            ]} />

            {handwritten ? (
              <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                Every field switched on below gets a blank line on the voucher. Nothing to type here.
              </p>
            ) : form.kind === 'rental' ? (
              <div className="space-y-2">
                {categories.length === 0 && <p className="text-sm text-muted-foreground">There are no bike categories yet: add them in Bike options.</p>}
                {form.items.map((item) => {
                  const category = byId.get(item.categoryId)
                  return (
                    <div key={item.key} className="flex items-center gap-2">
                      <Input aria-label="Number of bikes" type="number" min={1} max={MAX_BIKES_PER_LINE} className="w-16"
                        value={item.quantity}
                        onChange={(event) => {
                          const quantity = Math.min(MAX_BIKES_PER_LINE, Math.max(1, Math.trunc(Number(event.target.value)) || 1))
                          setItem(item.key, (current) => ({ ...current, quantity }))
                        }} />
                      <span className="text-sm text-muted-foreground">×</span>
                      <Select value={item.categoryId}
                        onValueChange={(id) => { const next = byId.get(id); if (next) setItem(item.key, (current) => withCategory(current, next)) }}>
                        <SelectTrigger aria-label="Category" className="min-w-0 flex-1"><SelectValue placeholder="Category" /></SelectTrigger>
                        <SelectContent>
                          {categories.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Select value={durationKey(item.duration)} disabled={!category}
                        onValueChange={(key) => setItem(item.key, (current) => ({ ...current, duration: durationFromKey(key) }))}>
                        <SelectTrigger aria-label="Duration" className="w-36"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {category && rentalDurations(category).map((duration) => (
                            <SelectItem key={durationKey(duration)} value={durationKey(duration)}>{formatDuration(duration, texts.en)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove this line" disabled={form.items.length === 1}
                        onClick={() => update({ items: form.items.filter((other) => other.key !== item.key) })}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  )
                })}
                {categories.length > 0 && (
                  <Button type="button" variant="outline" size="sm" disabled={form.items.length >= MAX_LINES}
                    onClick={() => update({ items: [...form.items, newItem(categories[0])] })}>
                    <Plus className="size-4" /> Add bikes
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <Label htmlFor="voucher-amount">Amount</Label>
                <div className="relative w-40">
                  <Input id="voucher-amount" type="number" inputMode="decimal" min={5} max={2000} step="0.01" className="pr-8"
                    value={form.amountText} onChange={(event) => update({ amountText: event.target.value })} />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">€</span>
                </div>
                <p className="text-xs text-muted-foreground">Between 5 and 2,000 €.</p>
              </div>
            )}
          </Step>

          <Step number={2} title="On the voucher" hint="Switch off what you don't want printed.">
            <Field label="For" field="recipient" form={form} onToggle={setVisible}>
              {!handwritten && <Input aria-label="For" maxLength={40} placeholder="Who receives it"
                value={form.recipient} onChange={(event) => update({ recipient: event.target.value })} />}
            </Field>
            <Field label="From" field="from" form={form} onToggle={setVisible}>
              {!handwritten && <Input aria-label="From" maxLength={40} placeholder="Who gives it"
                value={form.from} onChange={(event) => update({ from: event.target.value })} />}
            </Field>
            <Field label="Message" field="message" form={form} onToggle={setVisible}
              note={handwritten ? 'Not printed on vouchers filled in by hand.' : undefined}>
              {!handwritten && (
                <>
                  <Select value={form.messageMode === 'preset' ? form.preset : form.messageMode}
                    onValueChange={(value) => {
                      if (value === 'none' || value === 'custom') update({ messageMode: value })
                      else update({ messageMode: 'preset', preset: value as PresetMessage })
                    }}>
                    <SelectTrigger aria-label="Message"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No message</SelectItem>
                      {PRESET_MESSAGES.map((preset) => (
                        <SelectItem key={preset} value={preset}>{PRESET_LABELS[preset]}: “{copy.presets[preset]}”</SelectItem>
                      ))}
                      <SelectItem value="custom">Write my own…</SelectItem>
                    </SelectContent>
                  </Select>
                  {form.messageMode === 'custom' && (
                    <Textarea aria-label="Your message" maxLength={140} rows={2} className="mt-2"
                      placeholder="Up to 140 characters" value={form.customText} onChange={(event) => update({ customText: event.target.value })} />
                  )}
                </>
              )}
            </Field>
            <Field label="Valid until" field="expiresOn" form={form} onToggle={setVisible}>
              {!handwritten && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" className="w-44 justify-start font-normal">
                      <CalendarDays className="size-4" /> {form.expiresOn ? displayDate(form.expiresOn) : 'Pick a date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={form.expiresOn ? dayToDate(form.expiresOn) : undefined}
                      defaultMonth={form.expiresOn ? dayToDate(form.expiresOn) : undefined}
                      onSelect={(date) => date && update({ expiresOn: isoDay(date) })} />
                  </PopoverContent>
                </Popover>
              )}
            </Field>
            <Field label="Issue date" field="issuedOn" form={form} onToggle={setVisible} note="A blank line: you write the date when you hand it over." />
            <Field label="Stamp and signature" field="stamp" form={form} onToggle={setVisible} />
            <Field label="Shop contacts" field="contacts" form={form} onToggle={setVisible} note="Address, phone, website and email." />
          </Step>

          <Step number={3} title="Print">
            <div className="space-y-2">
              <Label>Design</Label>
              <Tiles value={`${form.design}-${form.gradient}`} columns={4} size="visual"
                onChange={(value) => { const choice = DESIGNS.find((d) => `${d.design}-${d.gradient}` === value); if (choice) update({ design: choice.design, gradient: choice.gradient }) }}
                options={DESIGNS.map((d) => ({ value: `${d.design}-${d.gradient}`, title: d.name, visual: <DesignSketch design={d.design} gradient={d.gradient} /> }))} />
              {form.gradient && <p className="text-xs text-muted-foreground">The colour versions use a lot of ink: on a home printer, the white ones come out better.</p>}
            </div>
            <div className="space-y-2">
              <Label>Size</Label>
              <Tiles value={form.format} columns={3} size="visual" onChange={(format) => update({ format })}
                options={(Object.keys(FORMATS) as VoucherFormat[]).map((format) => ({
                  value: format,
                  title: FORMAT_INFO[format].name,
                  description: (
                    <>
                      <span className="block">{FORMATS[format].cardMm.w} × {FORMATS[format].cardMm.h} mm</span>
                      <span className="block">{FORMATS[format].slots.length} per A4 sheet</span>
                      <span className="mt-1 block">{FORMAT_INFO[format].use}</span>
                    </>
                  ),
                  visual: <SheetSketch format={format} copies={FORMATS[format].slots.length} height={64} />,
                }))} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Language of the voucher</Label>
                <ToggleGroup type="single" variant="outline" className="justify-start" value={form.language}
                  onValueChange={(value) => value && update({ language: value as VoucherLanguage })}>
                  {LANGUAGES.map(({ value, label }) => <ToggleGroupItem key={value} value={value} className="px-3">{label}</ToggleGroupItem>)}
                </ToggleGroup>
              </div>
              <div className="space-y-2">
                <Label htmlFor="voucher-copies">Copies</Label>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="outline" size="icon" aria-label="One copy less" disabled={form.copies <= 1}
                    onClick={() => update({ copies: clampCopies(form.copies - 1) })}><Minus className="size-4" /></Button>
                  <Input id="voucher-copies" type="number" min={1} max={MAX_COPIES} className="w-16 text-center" value={form.copies}
                    onChange={(event) => update({ copies: clampCopies(Number(event.target.value)) })} />
                  <Button type="button" variant="outline" size="icon" aria-label="One copy more" disabled={form.copies >= MAX_COPIES}
                    onClick={() => update({ copies: clampCopies(form.copies + 1) })}><Plus className="size-4" /></Button>
                </div>
                <p className="text-xs text-muted-foreground">{sheets} A4 {sheets === 1 ? 'sheet' : 'sheets'}</p>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Cutting</Label>
              <Tiles value={form.cut} columns={2} size="small" onChange={(cut: CutGuide) => update({ cut })} options={[
                { value: 'marks', title: 'Paper trimmer', description: 'Small marks at the corners, outside the cards', visual: <CutSketch cut="marks" /> },
                { value: 'lines', title: 'Scissors', description: 'The outline of every card, to follow', visual: <CutSketch cut="lines" /> },
              ]} />
            </div>
          </Step>
        </div>

        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <section className="space-y-3 rounded-lg border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ToggleGroup type="single" variant="outline" size="sm" value={view} onValueChange={(value) => value && setView(value as 'card' | 'sheet')}>
                <ToggleGroupItem value="card" className="px-3">One voucher</ToggleGroupItem>
                <ToggleGroupItem value="sheet" className="px-3">A4 sheet</ToggleGroupItem>
              </ToggleGroup>
              <div className="flex gap-2">
                <Button type="button" variant="outline" disabled={!ready} asChild={ready}>
                  {ready ? <a href={preview.sheetUrl!} download={fileName}><Download className="size-4" /> Download PDF</a> : <span><Download className="size-4" /> Download PDF</span>}
                </Button>
                <Button type="button" disabled={!ready} onClick={() => printFrame.current?.contentWindow?.print()}>
                  <Printer className="size-4" /> Print {sheets === 1 ? '1 sheet' : `${sheets} sheets`}
                </Button>
              </div>
            </div>

            <div className={cn('mx-auto overflow-hidden rounded-md bg-neutral-100', view === 'card' ? 'max-w-2xl' : 'max-w-xl')} style={{ aspectRatio: ratio }}>
              {shownUrl ? (
                <iframe key={view} src={`${shownUrl}#toolbar=0&navpanes=0&view=Fit`} title="Voucher preview" className="size-full" />
              ) : (
                <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                  {problem ?? 'Preparing the preview…'}
                </div>
              )}
            </div>
            <p className="min-h-5 text-sm text-muted-foreground" role="status">
              {problem ? problem : preview.status === 'rendering' ? <><Loader2 className="mr-1 inline size-4 animate-spin" />Updating the preview…</>
                : preview.status === 'error' ? `The preview failed: ${preview.message}` : null}
            </p>
            {/* The sheet that Print sends to the printer, whichever preview is on screen. */}
            {preview.sheetUrl && (
              <iframe ref={printFrame} src={preview.sheetUrl} title="Printable sheet" aria-hidden tabIndex={-1}
                className="pointer-events-none fixed -left-[9999px] top-0 h-[297mm] w-[210mm] opacity-0" />
            )}
          </section>
          <GiftVoucherPrintGuide format={form.format} copies={form.copies} />
        </div>
      </div>
    </div>
  )
}

function Step({ number, title, hint, children }: { number: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#366DA1] text-sm font-semibold text-white">{number}</span>
        <div>
          <h2 className="font-semibold leading-7">{title}</h2>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

/** A choice shown as tiles: one is always selected, like a radio group. */
function Tiles<T extends string>({ value, onChange, options, columns, size = 'large' }: {
  value: T
  onChange: (value: T) => void
  options: { value: T; title: string; description?: ReactNode; visual?: ReactNode }[]
  columns: 2 | 3 | 4
  size?: 'large' | 'small' | 'visual'
}) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={(next) => next && onChange(next as T)}
      className={cn('grid w-full gap-2', columns === 2 ? 'grid-cols-2' : columns === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}
          className={cn(
            'h-auto w-full min-w-0 justify-start rounded-lg border bg-white text-left font-normal shadow-none hover:bg-muted/60',
            'data-[state=on]:border-[#366DA1] data-[state=on]:bg-[#366DA1]/5 data-[state=on]:ring-1 data-[state=on]:ring-[#366DA1]',
            size === 'visual' ? 'flex-col items-center gap-2 p-2 text-center' : 'items-start gap-3 p-3',
          )}>
          {option.visual && <span aria-hidden className={cn('flex shrink-0 items-center justify-center', size !== 'visual' && 'mt-0.5')}>{option.visual}</span>}
          <span className="min-w-0">
            <span className={cn('block font-medium', size === 'large' ? 'text-sm' : 'text-xs')}>{option.title}</span>
            {option.description && <span className="block whitespace-normal text-xs leading-snug text-muted-foreground">{option.description}</span>}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** A thumbnail of each design: enough to tell the ticket's stub from the poster's big headline. */
function DesignSketch({ design, gradient }: { design: VoucherForm['design']; gradient: boolean }) {
  const id = `sketch-${design}-${gradient}`
  const text = gradient ? '#ffffff' : BLUE
  return (
    <svg viewBox="0 0 135 94" className="rounded-sm drop-shadow-sm" style={{ height: 56, width: 'auto' }} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={BLUE} /><stop offset="1" stopColor={PURPLE} /></linearGradient>
      </defs>
      <rect width="135" height="94" fill="#fff" stroke="#e5e5e5" />
      {design === 'ticket' ? (
        <>
          {gradient && <rect width="96" height="94" fill={`url(#${id})`} />}
          <rect x="97" width="38" height="94" fill="#f2f2f2" />
          <line x1="97" y1="0" x2="97" y2="94" stroke="#bbb" strokeDasharray="3 3" />
          <rect x="10" y="10" width="34" height="9" rx="2" fill={gradient ? '#fff' : PURPLE} opacity={gradient ? 0.9 : 0.85} />
          <rect x="10" y="26" width="18" height="6" fill={gradient ? '#fff' : PURPLE} />
          <rect x="10" y="42" width="70" height="12" fill={text} />
          <rect x="10" y="58" width="52" height="12" fill={text} />
          <rect x="104" y="30" width="24" height="7" fill="#3d3d3b" />
          <circle cx="116" cy="66" r="11" fill="none" stroke="#aaa" strokeDasharray="2 2" />
        </>
      ) : (
        <>
          {gradient && <rect width="135" height="94" fill={`url(#${id})`} />}
          <rect x="8" y="8" width="52" height="20" rx="2" fill={gradient ? '#fff' : BLUE} opacity={0.9} />
          <polygon points="88,10 128,10 124,19 84,19" fill={gradient ? '#fff' : PURPLE} />
          <rect x="8" y="42" width="14" height="16" fill={gradient ? '#e7dcf0' : PURPLE} />
          <rect x="25" y="42" width="58" height="16" fill={text} />
          <rect x="8" y="74" width="26" height="7" fill={gradient ? '#fff' : PURPLE} />
          <rect x="98" y="66" width="30" height="18" rx="2" fill="none" stroke={gradient ? '#fff' : '#aaa'} strokeDasharray="2 2" />
        </>
      )}
    </svg>
  )
}

function CutSketch({ cut }: { cut: CutGuide }) {
  return (
    <svg viewBox="0 0 40 30" style={{ height: 32, width: 'auto' }} aria-hidden>
      <rect x="8" y="6" width="24" height="18" fill="#366DA1" opacity="0.15" />
      {cut === 'marks' ? (
        <g stroke="#3d3d3b" strokeWidth="1">
          <path d="M8 1v3M32 1v3M8 26v3M32 26v3M2 6h4M2 24h4M34 6h4M34 24h4" />
        </g>
      ) : (
        <rect x="8" y="6" width="24" height="18" fill="none" stroke="#3d3d3b" strokeDasharray="2 1.5" />
      )}
    </svg>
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
        <Label htmlFor={id} className={on ? undefined : 'text-muted-foreground line-through decoration-muted-foreground/40'}>{label}</Label>
        <Switch id={id} checked={on} onCheckedChange={(checked) => onToggle(field, checked)} aria-label={`Print ${label.toLowerCase()}`} />
      </div>
      {on && children}
      {on && note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

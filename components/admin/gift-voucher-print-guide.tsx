'use client'

import { ChevronDown, FileStack, Printer, Scissors, ScanEye, Droplets } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { LucideIcon } from 'lucide-react'
import type { VoucherFormat } from '@/lib/gift-vouchers/layout'
import { FORMATS, pageSizeMm } from '@/lib/gift-vouchers/layout'

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: FileStack,
    title: 'Paper',
    body: 'Plain paper for a test. For the real voucher, matte or satin cardstock of 200–250 g/m². Check the heaviest paper your printer takes in its manual, and use the rear or manual feed tray if it has one.',
  },
  {
    icon: Printer,
    title: 'Printer settings',
    body: 'Scale "Actual size" or 100 %, never "Fit to page", or the cut marks move. Orientation as in the PDF, high quality, paper type "Cardstock" or "Heavy paper".',
  },
  {
    icon: ScanEye,
    title: 'Test on plain paper first',
    body: 'Print one sheet on plain paper, lay it on the cardstock and hold both against the light: the cards should sit where you expect before you use the good paper.',
  },
  {
    icon: Scissors,
    title: 'Cutting',
    body: 'With "Corner marks", use a paper trimmer or a cutter with a metal ruler and cut along the lines that join the marks: they stay outside the card. With "Cut lines", every card has its outline printed on it, to follow with scissors.',
  },
  {
    icon: Droplets,
    title: 'Ink',
    body: 'The colour versions cover the card in the blue and purple gradient and use a lot of ink. On a home printer the white ones are the better choice.',
  },
]

/** A sheet of the chosen format drawn to scale, with its cards: how the vouchers come out of the printer. */
export function SheetSketch({ format, copies, height = 144 }: { format: VoucherFormat; copies: number; height?: number }) {
  const { page, cardMm, slots } = FORMATS[format]
  const { w, h } = pageSizeMm(format)
  const filled = Math.min(copies, slots.length)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="shrink-0 drop-shadow-sm" style={{ height, width: 'auto' }} role="img" aria-label={`A4 ${page} sheet with ${slots.length} cards`}>
      <rect width={w} height={h} fill="white" stroke="#d4d4d4" />
      {slots.map((slot, i) => (
        <rect key={i} x={slot.xMm} y={slot.yMm} width={cardMm.w} height={cardMm.h} rx={1.5}
          fill={i < filled ? '#366DA1' : 'none'} fillOpacity={i < filled ? 0.18 : 0}
          stroke={i < filled ? '#366DA1' : '#a3a3a3'} strokeDasharray={i < filled ? undefined : '3 2'} />
      ))}
    </svg>
  )
}

export function GiftVoucherPrintGuide({ format, copies }: { format: VoucherFormat; copies: number }) {
  const perSheet = FORMATS[format].slots.length
  const sheets = Math.ceil(copies / perSheet)
  return (
    <Collapsible className="rounded-lg border bg-white">
      <CollapsibleTrigger className="group flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium">
        How to print on cardstock
        <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 border-t px-4 py-4">
        <div className="flex items-center gap-4">
          <SheetSketch format={format} copies={copies} />
          <p className="text-sm text-muted-foreground">
            {perSheet} {perSheet === 1 ? 'card' : 'cards'} per A4 sheet. {copies} {copies === 1 ? 'copy' : 'copies'} = {sheets}{' '}
            {sheets === 1 ? 'sheet' : 'sheets'}
            {copies % perSheet !== 0 && sheets > 0 ? `, the last one with ${copies % perSheet} ${copies % perSheet === 1 ? 'card' : 'cards'}` : ''}.
            {' '}Coloured cards are printed; dashed ones stay empty on the first sheet.
          </p>
        </div>
        <ol className="space-y-3">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#366DA1]/10 text-[#366DA1]">
                <Icon className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-medium">{i + 1}. {title}</p>
                <p className="text-sm text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  )
}

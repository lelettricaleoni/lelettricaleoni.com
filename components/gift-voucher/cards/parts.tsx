import { View, Text, Svg, Polygon, Rect, Defs, LinearGradient, Stop, Line, Circle } from '@react-pdf/renderer'
import type { Labelled, VoucherText } from '@/lib/gift-vouchers/text'
import { BRAND } from '../brand/fonts'

/** Points per millimetre: React-PDF measures in points. */
export const MM = 72 / 25.4

/** The postcard is the size every design is drawn for; the others scale from it. */
export const REFERENCE_WIDTH = 135 * MM

export type CardProps = { text: VoucherText; width: number; height: number; gradient: boolean }

/** A size for this card: scaled from the postcard, never below `min` so the mini card stays legible. */
export function scaler(width: number) {
  const k = width / REFERENCE_WIDTH
  return (size: number, min: number) => Math.max(min, size * k)
}

export const GREY = '#6f6f6e'
export const LIGHT_GREY = '#a9a9a8'

/** On the gradient the logo turns white, except its dark ribbon and the white lettering on it. */
export const whiteLogo = (fill: string) => (fill === BRAND.white || fill.startsWith('#3d3d3') ? fill : BRAND.white)

export function Gradient({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }}>
      <Defs>
        <LinearGradient id="voucher-gradient" x1="0" y1="0" x2="1" y2="1">
          <Stop offset={0} stopColor={BRAND.blue} />
          <Stop offset={1} stopColor={BRAND.purple} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#voucher-gradient)" />
    </Svg>
  )
}

/** The slanted tag of the 2026 price poster, the one that carries the phone number. */
export function Tag({ text, size, color, textColor }: { text: string; size: number; color: string; textColor: string }) {
  const height = size * 1.9
  const slant = height * 0.45
  // Lato Black is about 0.6 em per character on average; the tag only needs to be roughly right.
  const width = text.length * size * 0.6 + slant * 2 + size * 0.8
  return (
    <View style={{ width, height, position: 'relative', justifyContent: 'center', alignItems: 'center' }}>
      <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Polygon points={`${slant},0 ${width},0 ${width - slant},${height} 0,${height}`} fill={color} />
      </Svg>
      <Text style={{ fontFamily: 'Lato', fontWeight: 900, fontSize: size, color: textColor }}>{text}</Text>
    </View>
  )
}

/** A line to write on: after a label it fills the rest of the row; with a width, it stands on its own. */
export function BlankLine({ color, height, width }: { color: string; height: number; width?: number }) {
  return <View style={{ height, borderBottomWidth: 0.7, borderBottomColor: color, ...(width ? { width } : { flexGrow: 1, marginLeft: height * 0.25 }) }} />
}

/** "Label value", or the label followed by a line to write on. */
export function LabelledLine({ field, size, color, lineColor, bold, align = 'left' }: {
  field: Labelled; size: number; color: string; lineColor: string; bold?: boolean; align?: 'left' | 'right'
}) {
  return field.value === null ? (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <Text style={{ fontSize: size, color, fontWeight: bold ? 700 : 400 }}>{field.label}</Text>
      <BlankLine color={lineColor} height={size * 1.2} />
    </View>
  ) : (
    <Text style={{ fontSize: size, color, fontWeight: bold ? 700 : 400, textAlign: align }}>{field.label} {field.value}</Text>
  )
}

/** The blank rental rows of a voucher filled in by hand: bikes, type and duration, each with its line. */
export function BlankRental({ rental, size, color, lineColor }: { rental: NonNullable<VoucherText['blankRental']>; size: number; color: string; lineColor: string }) {
  const label = { fontSize: size, fontWeight: 700 as const, color }
  return (
    <View>
      {Array.from({ length: rental.lines }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', marginBottom: size * 0.7 }}>
          <Text style={label}>{rental.bikes}</Text>
          <View style={{ marginLeft: size * 0.25 }}><BlankLine color={lineColor} height={size * 1.3} width={size * 2.2} /></View>
          <Text style={{ ...label, marginLeft: size * 0.8 }}>{rental.type}</Text>
          <BlankLine color={lineColor} height={size * 1.3} />
          <Text style={{ ...label, marginLeft: size * 0.8 }}>{rental.duration}</Text>
          <View style={{ marginLeft: size * 0.25 }}><BlankLine color={lineColor} height={size * 1.3} width={size * 4} /></View>
        </View>
      ))}
    </View>
  )
}

export function Perforation({ height, color }: { height: number; color: string }) {
  return (
    <Svg width={4} height={height}>
      <Line x1={2} y1={0} x2={2} y2={height} stroke={color} strokeWidth={0.8} strokeDasharray="2.5 2.5" />
    </Svg>
  )
}

export function StampCircle({ diameter, color }: { diameter: number; color: string }) {
  return (
    <Svg width={diameter} height={diameter}>
      <Circle cx={diameter / 2} cy={diameter / 2} r={diameter / 2 - 1} stroke={color} strokeWidth={0.8} strokeDasharray="2 2" fill="none" />
    </Svg>
  )
}

/** A smaller hero for more rental lines, so three or four still fit. */
export function heroSize(lines: number, sizes: [one: number, two: number, more: number]): number {
  return lines <= 1 ? sizes[0] : lines === 2 ? sizes[1] : sizes[2]
}

/**
 * Anton's glyphs rise well above the box React-PDF gives a line at 1.15, so a line under them ran into the
 * letters. Every Anton line uses this height, and every budget below counts with it.
 */
export const ANTON_LINE = 1.32
/** Average advance widths, in em, close enough to tell how many lines a text takes. */
export const EM = { anton: 0.47, lato: 0.5, latoBold: 0.53 } as const

export function lineCount(text: string, size: number, width: number, em: number = EM.lato): number {
  return Math.max(1, Math.ceil((text.length * em * size) / width))
}

export type HeroLayout = { size: number; durationSize: number; beside: boolean }

/**
 * The biggest size the rental lines can take in the height left for them, with each duration beside its bike
 * when every line has room for it, under it otherwise (the same for all lines, so they stay aligned).
 */
export function rentalHero(
  lines: { quantity: number; name: string; duration: string }[],
  { height, width, max, minDuration, gap, allowBeside }: { height: number; width: number; max: number; minDuration: number; gap: number; allowBeside: boolean },
): HeroLayout {
  // The duration reads at a fixed minimum, but never larger than three quarters of its bike.
  const durationFor = (size: number) => Math.max(size * 0.42, Math.min(minDuration, size * 0.75))
  const heads = lines.map((line) => `${line.quantity} × ${line.name}`)
  const widest = Math.max(...heads.map((head) => head.length), 1)
  const byWidth = width / (widest * EM.anton)
  const sizeFor = (beside: boolean) => {
    const perLine = (size: number) => size * ANTON_LINE + (beside ? 0 : durationFor(size) * 1.25) + gap
    // perLine is increasing in size: find the largest size that fits by halving.
    const top = Math.min(max, byWidth)
    if (perLine(top) * lines.length <= height) return top
    let lo = 1, hi = top
    for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (perLine(mid) * lines.length <= height) lo = mid; else hi = mid }
    return lo
  }
  if (allowBeside) {
    const size = sizeFor(true)
    const durationSize = durationFor(size)
    const fits = lines.every((line, i) => heads[i].length * EM.anton * size + gap * 2 + line.duration.length * EM.latoBold * durationSize <= width)
    if (fits) return { size, durationSize, beside: true }
  }
  const size = sizeFor(false)
  return { size, durationSize: durationFor(size), beside: false }
}

/**
 * The largest size, from `max` down to `min`, at which a text fits in `lines` lines. A personal message is
 * shrunk to fit rather than cut; at the smallest size it may take more lines, and the budget counts them.
 */
export function fitText(text: string, { max, min, width, lines }: { max: number; min: number; width: number; lines: number }): { size: number; lines: number } {
  const atMax = lineCount(text, max, width)
  if (atMax <= lines) return { size: max, lines: atMax }
  const size = Math.max(min, (lines * width) / (text.length * EM.lato))
  return { size, lines: lineCount(text, size, width) }
}

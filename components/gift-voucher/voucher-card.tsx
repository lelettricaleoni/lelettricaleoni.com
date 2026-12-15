import { View, Text, Svg, Rect, Defs, LinearGradient, Stop } from '@react-pdf/renderer'
import type { VoucherText } from '@/lib/gift-vouchers/text'
import { FORMATS, type VoucherFormat } from '@/lib/gift-vouchers/layout'
import { ShapeView } from './brand/shape'
import { BRAND } from './brand/fonts'
import { logo, ribbon, wedges, wrench } from './brand/shapes.generated'

export type VoucherStyle = 'classic' | 'full'

export const MM = 72 / 25.4

/** The postcard is the reference size; the other formats scale from it, with floors so the mini stays legible. */
const REFERENCE_WIDTH = FORMATS.postcard.cardMm.w * MM

type Palette = { text: string; muted: string; accent: string; amount: string; footerBg: string; footerText: string; stamp: string; decor: string; decorOpacity: number }

const PALETTES: Record<VoucherStyle, Palette> = {
  classic: { text: BRAND.dark, muted: BRAND.grey, accent: BRAND.blue, amount: BRAND.purple, footerBg: BRAND.dark, footerText: BRAND.white, stamp: '#a9a9a8', decor: BRAND.line, decorOpacity: 0.6 },
  full: { text: BRAND.white, muted: BRAND.white, accent: BRAND.white, amount: BRAND.white, footerBg: BRAND.dark, footerText: BRAND.white, stamp: BRAND.white, decor: BRAND.white, decorOpacity: 0.14 },
}

/** On the gradient the logo turns white, except its dark ribbon and the white lettering on it. */
const whiteLogo = (fill: string) => (fill === BRAND.white || fill.startsWith('#3d3d3') ? fill : BRAND.white)

/** A smaller font for a longer line, never below `min`. */
const fit = (size: number, length: number, comfortable: number, min: number) => Math.max(min, length > comfortable ? (size * comfortable) / length : size)

/**
 * One voucher, drawn at its format's size. It only lays out words already decided by voucherText.
 * `code` is where a voucher's own code will go once vouchers are saved; nothing shows it yet.
 */
export function VoucherCard({ text, format, style }: { text: VoucherText; format: VoucherFormat; style: VoucherStyle; code?: string }) {
  const { w, h } = FORMATS[format].cardMm
  const width = w * MM
  const height = h * MM
  const k = width / REFERENCE_WIDTH
  const mini = format === 'mini'
  const c = PALETTES[style]
  const size = (base: number, min: number) => Math.max(min, base * k)
  const pad = size(14, 8)
  const footerHeight = size(17, 11)
  const ribbonWidth = width * (mini ? 0.5 : 0.46)
  const longestItem = Math.max(0, ...(text.items ?? []).map((line) => line.length))
  const itemSize = fit(size(text.items && text.items.length > 2 ? 12 : 15, 7), longestItem, mini ? 22 : 30, mini ? 6 : 8)
  const contacts = text.contacts?.join('  ·  ')
  const stampHeight = size(30, 17)

  return (
    <View style={{ width, height, position: 'relative', overflow: 'hidden', backgroundColor: BRAND.white, fontFamily: 'Lato', color: c.text }}>
      {style === 'full' && (
        <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }}>
          <Defs>
            <LinearGradient id="voucher-bg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset={0} stopColor={BRAND.blue} />
              <Stop offset={1} stopColor={BRAND.purple} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={width} height={height} fill="url(#voucher-bg)" />
        </Svg>
      )}

      {/* Decoration, as on the flyers: pale wedges top right, the crossed tools bottom right. */}
      <View style={{ position: 'absolute', top: -height * 0.08, right: -width * 0.05 }}>
        <ShapeView shape={wedges} width={width * 0.55} recolor={style === 'full' ? BRAND.white : undefined} opacity={style === 'full' ? 0.1 : 1} />
      </View>
      <View style={{ position: 'absolute', right: -width * 0.03, bottom: footerHeight + stampHeight + size(10, 5) }}>
        <ShapeView shape={wrench} width={width * 0.22} recolor={c.decor} opacity={c.decorOpacity} />
      </View>

      {/* Header: logo left, title in the dark ribbon right. */}
      <View style={{ position: 'absolute', top: pad * 0.8, left: pad, right: pad, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <ShapeView shape={logo} width={width * (mini ? 0.36 : 0.34)} recolor={style === 'full' ? whiteLogo : undefined} />
        <View style={{ width: ribbonWidth, position: 'relative', justifyContent: 'center', alignItems: 'center' }}>
          <ShapeView shape={ribbon} width={ribbonWidth} />
          <Text style={{ position: 'absolute', fontFamily: 'Anton', color: BRAND.white, fontSize: (ribbonWidth * ribbon.height) / ribbon.width * 0.62, letterSpacing: 1.2 * k, textTransform: 'uppercase' }}>
            {text.title}
          </Text>
        </View>
      </View>

      {/* Body: who it is for, what it is worth, the message. */}
      <View style={{ position: 'absolute', top: height * (mini ? 0.33 : 0.31), left: pad, right: pad + width * (mini ? 0.02 : 0.08), bottom: footerHeight + size(34, 20), justifyContent: 'center' }}>
        {(text.recipient || text.from) && (
          <Text style={{ fontSize: size(9.5, 6), color: c.muted, marginBottom: size(4, 2), maxLines: mini ? 2 : 1, textOverflow: 'ellipsis' }}>
            {[text.recipient, text.from].filter(Boolean).join('   ·   ')}
          </Text>
        )}
        {text.items?.map((line, i) => (
          <Text key={i} style={{ fontFamily: 'Anton', fontSize: itemSize, color: c.accent, letterSpacing: 0.3 * k, marginBottom: size(1.5, 1), maxLines: 1, textOverflow: 'ellipsis' }}>
            {line}
          </Text>
        ))}
        {text.amount && (
          <Text style={{ fontFamily: 'Anton', fontSize: text.amount.includes('_') ? size(16, 8) : size(40, 20), color: c.amount, lineHeight: 1.3, marginBottom: size(2, 1) }}>
            {text.amount}
          </Text>
        )}
        {(text.rentalNote || text.amountNote) && !mini && (
          <Text style={{ fontSize: size(7.5, 5.5), fontStyle: 'italic', color: c.muted, marginTop: size(2, 1), maxLines: 1, textOverflow: 'ellipsis' }}>
            {text.rentalNote ?? text.amountNote}
          </Text>
        )}
        {text.message && (
          <Text style={{ fontSize: fit(size(10.5, 6.5), text.message.length, mini ? 50 : 80, mini ? 5.5 : 7.5), fontStyle: 'italic', color: style === 'full' ? BRAND.white : BRAND.purple, marginTop: size(6, 2.5), maxLines: mini ? 2 : 3, textOverflow: 'ellipsis' }}>
            «{text.message}»
          </Text>
        )}
      </View>

      {/* Bottom: dates left, stamp right. */}
      <View style={{ position: 'absolute', left: pad, right: pad, bottom: footerHeight + size(6, 3), flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          {text.expiresOn && <Text style={{ fontSize: size(8, 5.5), fontWeight: 700, color: c.text }}>{text.expiresOn}</Text>}
          {text.issuedOn && <Text style={{ fontSize: size(8, 5.5), color: c.muted, marginTop: size(3, 1.5) }}>{text.issuedOn}</Text>}
        </View>
        {text.stamp && (
          <View style={{ width: width * (mini ? 0.3 : 0.27), height: stampHeight, borderWidth: 0.8, borderStyle: 'dashed', borderColor: c.stamp, borderRadius: 3, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: size(2, 1) }}>
            <Text style={{ fontSize: size(6, 4.5), color: style === 'full' ? BRAND.white : BRAND.grey }}>{text.stamp}</Text>
          </View>
        )}
      </View>

      {/* Footer: the shop's contacts on the dark strip of the flyers. */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: footerHeight, backgroundColor: c.footerBg, justifyContent: 'center', alignItems: 'center', paddingHorizontal: pad }}>
        {contacts && (
          <Text style={{ fontSize: fit(size(7.5, 5), contacts.length, mini ? 70 : 90, 4.2), color: c.footerText, maxLines: 1, textOverflow: 'ellipsis' }}>
            {contacts}
          </Text>
        )}
      </View>
    </View>
  )
}

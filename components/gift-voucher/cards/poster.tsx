import { View, Text } from '@react-pdf/renderer'
import { ShapeView } from '../brand/shape'
import { BRAND } from '../brand/fonts'
import { logo, wedges, wrench } from '../brand/shapes.generated'
import {
  ANTON_LINE, BlankLine, BlankRental, EM, Gradient, fitText, GREY, LIGHT_GREY, LabelledLine, Tag, lineCount, rentalHero, scaler,
  whiteLogo, type CardProps,
} from './parts'

/**
 * "Poster": the 2026 price poster brought down to a card. Big logo, the gift in the poster's two colours (how
 * many in purple, which bike in blue), the large pale wrench behind, the phone number in the purple tag.
 *
 * Header and footer take what they need; the gift is sized to the band left between them.
 */
export function PosterCard({ text, width, height, gradient }: CardProps) {
  const s = scaler(width)
  const mini = width < 300
  const pad = s(18, 9)
  const ink = gradient ? BRAND.white : BRAND.dark
  const muted = gradient ? '#e9e4f0' : GREY
  const blue = gradient ? BRAND.white : BRAND.blue
  const purple = gradient ? '#e7dcf0' : BRAND.purple
  const lineColor = gradient ? BRAND.white : BRAND.dark

  const logoWidth = width * 0.44
  const sideWidth = width * 0.42
  const tag = { size: s(11, 6) }
  const names = { size: s(12, 6.5), small: s(8.5, 5.2) }
  const small = s(8, 5)
  const contact = { size: s(6.6, 4.3), tag: s(7, 4.4) }
  const stamp = { width: width * 0.24, height: s(34, 18) }
  const message = { size: s(10.5, 5.8), gap: s(5, 2) }
  const note = { size: s(7.5, 5), show: Boolean(text.note) && !mini }

  const recipientLines = text.recipient ? (text.recipient.value === null ? 1 : Math.min(2, lineCount(`${text.recipient.label} ${text.recipient.value}`, names.size, sideWidth, EM.latoBold))) : 0
  const fromLines = text.from ? (text.from.value === null ? 1 : Math.min(2, lineCount(`${text.from.label} ${text.from.value}`, names.small, sideWidth))) : 0
  const sideHeight = s(6, 2) + tag.size * 1.9 + (recipientLines ? s(8, 3) + recipientLines * names.size * 1.25 : 0) + (fromLines ? s(2, 1) + fromLines * names.small * 1.25 : 0)
  const headerBottom = pad * 0.8 + Math.max((logoWidth * logo.height) / logo.width, sideHeight)
  const footerHeight = Math.max(
    text.stamp ? stamp.height : 0,
    (text.expiresOn ? small * 1.3 : 0) + (text.issuedOn ? s(3, 1) + small * 1.3 : 0) + (text.contacts ? s(5, 2) + Math.max(contact.tag * 1.9, contact.size * 2.5) : 0),
  )
  const bandTop = headerBottom + s(6, 2)
  const bandHeight = height - s(10, 5) - footerHeight - s(6, 2) - bandTop
  const heroWidth = width * (mini ? 0.66 : 0.7) - pad
  const messageFit = text.message ? fitText(text.message, { max: message.size, min: s(7, 4.8), width: heroWidth, lines: 2 }) : null
  const messageLines = messageFit?.lines ?? 0
  const extras = (note.show ? note.size * 1.3 + s(1, 0.5) : 0) + (messageFit ? message.gap + messageLines * messageFit.size * 1.3 : 0)
  const heroRoom = Math.max(bandHeight - extras, 10)
  const lines = text.rental ?? []
  const heroLayout = rentalHero(lines, { height: heroRoom, width: heroWidth, max: s(30, 13), minDuration: s(6.5, 4.6), gap: s(3, 1), allowBeside: lines.length > 2 })
  const amountSize = Math.min(s(60, 26), heroRoom / ANTON_LINE)

  return (
    <View style={{ width, height, position: 'relative', backgroundColor: BRAND.white, fontFamily: 'Lato', overflow: 'hidden' }}>
      {gradient && <Gradient width={width} height={height} />}
      <View style={{ position: 'absolute', left: -width * 0.08, top: height * 0.3 }}>
        <ShapeView shape={wedges} width={width * 0.75} recolor={gradient ? BRAND.white : undefined} opacity={gradient ? 0.08 : 0.75} />
      </View>
      <View style={{ position: 'absolute', right: -width * 0.06, bottom: -height * 0.1 }}>
        <ShapeView shape={wrench} width={width * 0.42} recolor={gradient ? BRAND.white : '#e4e4e3'} opacity={gradient ? 0.12 : 1} />
      </View>

      <View style={{ position: 'absolute', top: pad * 0.8, left: pad, right: pad, flexDirection: 'row', justifyContent: 'space-between' }}>
        <ShapeView shape={logo} width={logoWidth} recolor={gradient ? whiteLogo : undefined} />
        <View style={{ alignItems: 'flex-end', paddingTop: s(6, 2), width: sideWidth }}>
          <Tag text={text.title} size={tag.size} color={gradient ? BRAND.white : BRAND.purple} textColor={gradient ? BRAND.purple : BRAND.white} />
          {text.recipient && (
            <View style={{ marginTop: s(8, 3), alignSelf: text.recipient.value === null ? 'stretch' : 'flex-end' }}>
              <LabelledLine field={text.recipient} size={names.size} color={ink} lineColor={lineColor} bold align="right" />
            </View>
          )}
          {text.from && (
            <View style={{ marginTop: s(2, 1), alignSelf: text.from.value === null ? 'stretch' : 'flex-end' }}>
              <LabelledLine field={text.from} size={names.small} color={muted} lineColor={lineColor} align="right" />
            </View>
          )}
        </View>
      </View>

      <View style={{ position: 'absolute', left: pad, width: heroWidth, top: bandTop, height: bandHeight, justifyContent: 'center', overflow: 'hidden' }}>
        {lines.map((line, i) => (
          <View key={i} style={{ flexDirection: heroLayout.beside ? 'row' : 'column', alignItems: heroLayout.beside ? 'flex-end' : 'flex-start', marginBottom: s(3, 1) }}>
            <View style={{ flexDirection: 'row' }}>
              <Text style={{ fontFamily: 'Anton', fontSize: heroLayout.size, color: purple, lineHeight: ANTON_LINE }}>{line.quantity} × </Text>
              <Text style={{ fontFamily: 'Anton', fontSize: heroLayout.size, color: blue, lineHeight: ANTON_LINE }}>{line.name}</Text>
            </View>
            <Text style={{ fontSize: heroLayout.durationSize, fontWeight: 700, color: muted, textTransform: 'uppercase', letterSpacing: 0.4, ...(heroLayout.beside ? { marginLeft: s(5, 2), marginBottom: heroLayout.size * 0.32 } : {}) }}>{line.duration}</Text>
          </View>
        ))}
        {text.blankRental && <BlankRental rental={text.blankRental} size={s(10, 5.5)} color={blue} lineColor={lineColor} />}
        {text.amount && (text.amount.value === null ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', width: heroWidth * 0.8 }}>
            <Text style={{ fontFamily: 'Anton', fontSize: s(20, 10), color: blue, lineHeight: ANTON_LINE }}>{text.amount.label} €</Text>
            <BlankLine color={lineColor} height={s(22, 11)} />
          </View>
        ) : (
          <Text style={{ fontFamily: 'Anton', fontSize: amountSize, color: blue, lineHeight: ANTON_LINE }}>{text.amount.value}</Text>
        ))}
        {note.show && <Text style={{ fontSize: note.size, fontStyle: 'italic', color: muted, marginTop: s(1, 0.5) }}>{text.note}</Text>}
        {text.message && messageFit && <Text style={{ fontSize: messageFit.size, fontStyle: 'italic', color: ink, marginTop: message.gap }}>{text.message}</Text>}
      </View>

      <View style={{ position: 'absolute', left: pad, right: pad, bottom: s(10, 5), flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ width: width - pad * 2 - stamp.width - s(8, 4) }}>
          {text.expiresOn && (
            text.expiresOn.value === null
              ? <View style={{ width: '60%' }}><LabelledLine field={text.expiresOn} size={small} color={ink} lineColor={lineColor} /></View>
              : <Text style={{ fontSize: small, color: ink }}>{text.expiresOn.label} <Text style={{ fontWeight: 900 }}>{text.expiresOn.value}</Text></Text>
          )}
          {text.issuedOn && <View style={{ width: '60%', marginTop: s(3, 1) }}><LabelledLine field={text.issuedOn} size={small} color={muted} lineColor={lineColor} /></View>}
          {text.contacts && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: s(5, 2) }}>
              <Tag text={text.contacts.phone} size={contact.tag} color={gradient ? BRAND.white : BRAND.purple} textColor={gradient ? BRAND.purple : BRAND.white} />
              <View style={{ marginLeft: s(5, 2) }}>
                <Text style={{ fontSize: contact.size, color: muted }}>{text.contacts.address}</Text>
                <Text style={{ fontSize: contact.size, color: muted }}>{text.contacts.web}    {text.contacts.email}</Text>
              </View>
            </View>
          )}
        </View>
        {text.stamp && (
          <View style={{ width: stamp.width, height: stamp.height, borderWidth: 0.8, borderStyle: 'dashed', borderColor: gradient ? BRAND.white : LIGHT_GREY, borderRadius: 3, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: s(2, 1), backgroundColor: gradient ? 'transparent' : BRAND.white }}>
            <Text style={{ fontSize: s(6, 4.2), color: muted }}>{text.stamp}</Text>
          </View>
        )}
      </View>
    </View>
  )
}

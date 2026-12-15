import { View, Text } from '@react-pdf/renderer'
import { ShapeView } from '../brand/shape'
import { BRAND } from '../brand/fonts'
import { logo, wedges, bolt } from '../brand/shapes.generated'
import {
  ANTON_LINE, BlankLine, BlankRental, EM, Gradient, fitText, GREY, LIGHT_GREY, LabelledLine, Perforation, StampCircle, Tag,
  lineCount, rentalHero, scaler, whiteLogo, type CardProps,
} from './parts'

/**
 * "Biglietto": the voucher as a ticket. The gift on the left, as large as the space allows; on the right a stub,
 * behind a perforation, holding what belongs to the shop: the expiry, the issue date and a circle for stamp and
 * signature.
 *
 * The left column is a budget: logo, tag, names and contacts take what they need, and the gift gets the rest.
 */
export function TicketCard({ text, width, height, gradient }: CardProps) {
  const s = scaler(width)
  const mini = width < 300
  const stubWidth = width * 0.29
  const mainWidth = width - stubWidth
  const pad = s(18, 9)
  const inner = mainWidth - pad * 2
  const ink = gradient ? BRAND.white : BRAND.dark
  const muted = gradient ? '#e9e4f0' : GREY
  const hero = gradient ? BRAND.white : BRAND.blue
  const accent = gradient ? BRAND.white : BRAND.purple
  const lineColor = gradient ? BRAND.white : BRAND.dark

  const logoWidth = mainWidth * (mini ? 0.4 : 0.42)
  const tag = { size: s(9.5, 5.5), gap: s(9, 3) }
  const names = { size: s(13, 6.5), small: s(9, 5.2), gap: s(8, 3) }
  const footer = { size: s(6.8, 4.4), gap: s(6, 3) }
  const note = { size: s(7.5, 5), show: Boolean(text.note) && !mini }
  const message = { size: s(10.5, 5.8), gap: s(5, 2) }

  const recipientLines = text.recipient ? (text.recipient.value === null ? 1 : Math.min(2, lineCount(`${text.recipient.label} ${text.recipient.value}`, names.size, inner, EM.latoBold))) : 0
  const namesHeight = text.recipient || text.from
    ? names.gap + recipientLines * names.size * 1.25 + (text.from ? s(2, 1) + names.small * 1.25 : 0)
    : 0
  const messageFit = text.message ? fitText(text.message, { max: message.size, min: s(7, 4.8), width: inner, lines: 2 }) : null
  const messageLines = messageFit?.lines ?? 0
  const bodyHeight = height - pad * 2
    - (logoWidth * logo.height) / logo.width - tag.gap - tag.size * 1.9
    - namesHeight
    - (text.contacts ? footer.gap + footer.size * 1.25 * 2 : 0)
    - s(8, 3)
  const extras = (note.show ? note.size * 1.3 + s(1, 0.5) : 0) + (messageFit ? message.gap + messageLines * messageFit.size * 1.3 : 0)
  const heroRoom = Math.max(bodyHeight - extras, 10)
  const lines = text.rental ?? []
  const heroLayout = rentalHero(lines, { height: heroRoom, width: inner, max: s(26, 12), minDuration: s(7, 5), gap: s(1, 0.5), allowBeside: true })
  const amountSize = Math.min(s(58, 26), heroRoom / ANTON_LINE)
  const stubInner = stubWidth - 4 - s(12, 6) * 2

  return (
    <View style={{ width, height, flexDirection: 'row', backgroundColor: BRAND.white, fontFamily: 'Lato', overflow: 'hidden' }}>
      <View style={{ width: mainWidth, height, position: 'relative', padding: pad }}>
        {gradient && <Gradient width={mainWidth} height={height} />}
        <View style={{ position: 'absolute', left: -mainWidth * 0.1, bottom: -height * 0.12 }}>
          <ShapeView shape={wedges} width={mainWidth * 0.8} recolor={gradient ? BRAND.white : undefined} opacity={gradient ? 0.08 : 0.7} />
        </View>

        <ShapeView shape={logo} width={logoWidth} recolor={gradient ? whiteLogo : undefined} />
        <View style={{ marginTop: tag.gap, flexDirection: 'row' }}>
          <Tag text={text.title} size={tag.size} color={gradient ? BRAND.white : BRAND.purple} textColor={gradient ? BRAND.purple : BRAND.white} />
        </View>

        {(text.recipient || text.from) && (
          <View style={{ marginTop: names.gap, width: inner }}>
            {text.recipient && <LabelledLine field={text.recipient} size={names.size} color={ink} lineColor={lineColor} bold />}
            {text.from && <View style={{ marginTop: s(2, 1) }}><LabelledLine field={text.from} size={names.small} color={muted} lineColor={lineColor} /></View>}
          </View>
        )}

        <View style={{ flexGrow: 1, justifyContent: 'center', width: inner, overflow: 'hidden' }}>
          {lines.map((line, i) => (
            <View key={i} style={{ flexDirection: heroLayout.beside ? 'row' : 'column', alignItems: heroLayout.beside ? 'flex-end' : 'flex-start', marginBottom: s(1, 0.5) }}>
              <Text style={{ fontFamily: 'Anton', fontSize: heroLayout.size, color: hero, lineHeight: ANTON_LINE }}>{line.quantity} × {line.name}</Text>
              <Text style={{ fontSize: heroLayout.durationSize, fontWeight: 700, color: accent, ...(heroLayout.beside ? { marginLeft: s(5, 2), marginBottom: heroLayout.size * 0.32 } : {}) }}>{line.duration}</Text>
            </View>
          ))}
          {text.blankRental && <BlankRental rental={text.blankRental} size={s(10, 5.5)} color={hero} lineColor={lineColor} />}
          {text.amount && (text.amount.value === null ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', width: inner * 0.8 }}>
              <Text style={{ fontFamily: 'Anton', fontSize: s(20, 10), color: hero, lineHeight: ANTON_LINE }}>{text.amount.label} €</Text>
              <BlankLine color={lineColor} height={s(22, 11)} />
            </View>
          ) : (
            <Text style={{ fontFamily: 'Anton', fontSize: amountSize, color: hero, lineHeight: ANTON_LINE }}>{text.amount.value}</Text>
          ))}
          {note.show && <Text style={{ fontSize: note.size, fontStyle: 'italic', color: muted, marginTop: s(1, 0.5) }}>{text.note}</Text>}
          {text.message && messageFit && <Text style={{ fontSize: messageFit.size, fontStyle: 'italic', color: ink, marginTop: message.gap }}>{text.message}</Text>}
        </View>

        {text.contacts && (
          <View style={{ marginTop: footer.gap }}>
            <Text style={{ fontSize: footer.size, color: muted }}>{text.contacts.address}    {text.contacts.phone}</Text>
            <Text style={{ fontSize: footer.size, color: muted }}>{text.contacts.web}    {text.contacts.email}</Text>
          </View>
        )}
      </View>

      <Perforation height={height} color={gradient ? BRAND.purple : '#bdbdbc'} />

      <View style={{ width: stubWidth - 4, height, backgroundColor: '#f2f2f2', padding: s(12, 6), justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch', alignItems: 'flex-end' }}>
          <ShapeView shape={bolt} width={stubWidth * 0.42} recolor={gradient ? BRAND.purple : undefined} />
        </View>
        <View style={{ alignSelf: 'stretch' }}>
          {text.expiresOn && (
            <View>
              <Text style={{ fontSize: s(7.5, 4.6), color: GREY }}>{text.expiresOn.label}</Text>
              {text.expiresOn.value === null
                ? <BlankLine color={BRAND.dark} height={s(16, 8)} width={stubInner} />
                : <Text style={{ fontFamily: 'Anton', fontSize: Math.min(s(17, 8.5), stubInner / (text.expiresOn.value.length * EM.anton)), color: BRAND.dark, lineHeight: ANTON_LINE }}>{text.expiresOn.value}</Text>}
            </View>
          )}
          {text.issuedOn && (
            <View style={{ marginTop: s(8, 3) }}>
              <Text style={{ fontSize: s(7.5, 4.6), color: GREY }}>{text.issuedOn.label}</Text>
              <BlankLine color={BRAND.dark} height={s(14, 7)} width={stubInner} />
            </View>
          )}
        </View>
        {text.stamp ? (
          <View style={{ alignItems: 'center' }}>
            <StampCircle diameter={stubWidth * (text.issuedOn ? 0.58 : 0.66)} color={LIGHT_GREY} />
            <Text style={{ fontSize: s(6.5, 4.2), color: GREY, marginTop: s(3, 1), textAlign: 'center' }}>{text.stamp}</Text>
          </View>
        ) : <View />}
      </View>
    </View>
  )
}

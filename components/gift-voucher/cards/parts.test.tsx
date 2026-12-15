import { describe, it, expect } from 'vitest'
import { ANTON_LINE, EM, fitText, lineCount, rentalHero } from './parts'

const line = (quantity: number, name: string, duration: string) => ({ quantity, name, duration })
const box = { width: 230, max: 26, minDuration: 7, gap: 1, allowBeside: true }

describe('rentalHero', () => {
  it('fills the height with one short line, up to the largest size', () => {
    expect(rentalHero([line(2, 'eMTB Front', '1 giorno')], { ...box, height: 200 })).toEqual({ size: 26, durationSize: expect.any(Number), beside: true })
  })

  it('keeps every line inside the height it is given', () => {
    const six = Array.from({ length: 6 }, (_, i) => line(i + 1, 'eMTB Full • Carbon', '3 giorni'))
    for (const height of [40, 80, 120]) {
      const hero = rentalHero(six, { ...box, height })
      const perLine = hero.size * ANTON_LINE + (hero.beside ? 0 : hero.durationSize * 1.25) + box.gap
      expect(perLine * six.length).toBeLessThanOrEqual(height + 0.01)
    }
  })

  it('keeps the longest line inside the width', () => {
    const hero = rentalHero([line(10, 'eMTB Full • Carbon', 'Nachmittag (14–19 Uhr)')], { ...box, height: 500 })
    expect('10 × eMTB Full • Carbon'.length * 0.47 * hero.size).toBeLessThanOrEqual(box.width + 0.01)
  })

  it('puts the duration under the bike for every line when one of them has no room beside it', () => {
    const hero = rentalHero([line(1, 'MTB', '1 giorno'), line(2, 'eMTB Full • Carbon', 'Nachmittag (14–19 Uhr)')], { ...box, height: 120 })
    expect(hero.beside).toBe(false)
  })

  it('never puts it beside when the design does not want it', () => {
    expect(rentalHero([line(1, 'MTB', '1 giorno')], { ...box, height: 120, allowBeside: false }).beside).toBe(false)
  })
})

describe('rentalHero, durations', () => {
  it('never makes the duration bigger than the bike it belongs to', () => {
    const six = Array.from({ length: 6 }, (_, i) => line(i + 1, 'eMTB Full • Carbon', 'pomeriggio (14–19)'))
    for (const allowBeside of [true, false]) {
      const hero = rentalHero(six, { ...box, height: 60, allowBeside })
      expect(hero.durationSize).toBeLessThanOrEqual(hero.size * 0.75 + 0.01)
    }
  })
})

describe('fitText', () => {
  const message = 'Herzlichen Glückwunsch zum bestandenen Abitur! Wir wünschen dir eine wunderschöne Radtour rund um den Gardasee.'

  it('keeps the largest size when the text fits in the lines allowed', () => {
    expect(fitText('Buon compleanno!', { max: 10.5, min: 6, width: 200, lines: 2 })).toEqual({ size: 10.5, lines: 1 })
  })

  it('shrinks a long message until it fits, instead of cutting it', () => {
    const fit = fitText(message, { max: 10.5, min: 5, width: 160, lines: 2 })
    expect(fit.size).toBeLessThan(10.5)
    expect(fit.lines).toBeLessThanOrEqual(2)
    expect(lineCount(message, fit.size, 160, EM.lato)).toBe(fit.lines)
  })

  it('takes one more line at the smallest size rather than going below it', () => {
    const fit = fitText(message, { max: 10.5, min: 6, width: 100, lines: 2 })
    expect(fit.size).toBe(6)
    expect(fit.lines).toBeGreaterThan(2)
  })
})

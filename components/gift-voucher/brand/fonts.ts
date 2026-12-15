import { Font } from '@react-pdf/renderer'

/**
 * The print fonts of the shop's flyers: Lato for text, and Anton standing in for Haettenschweiler (a Microsoft
 * font that cannot be embedded in a PDF we hand out). Both are OFL and served from public/fonts/gift-voucher.
 *
 * `base` is where the .ttf files are: '/fonts/gift-voucher' in the browser, a directory path on the server.
 */
let registeredFrom: string | null = null

export function registerVoucherFonts(base: string): void {
  if (registeredFrom === base) return
  Font.register({
    family: 'Lato',
    fonts: [
      { src: `${base}/Lato-Regular.ttf`, fontWeight: 400 },
      { src: `${base}/Lato-Italic.ttf`, fontWeight: 400, fontStyle: 'italic' },
      { src: `${base}/Lato-Bold.ttf`, fontWeight: 700 },
      { src: `${base}/Lato-Black.ttf`, fontWeight: 900 },
    ],
  })
  Font.register({ family: 'Anton', src: `${base}/Anton-Regular.ttf` })
  // Names and German compounds must not be split with a hyphen the person did not write.
  Font.registerHyphenationCallback((word) => [word])
  registeredFrom = base
}

export const BRAND = {
  blue: '#366da1',
  purple: '#795f91',
  dark: '#3d3d3b',
  grey: '#4a4a49',
  pale: '#f0f0f0',
  line: '#dadad9',
  white: '#ffffff',
} as const

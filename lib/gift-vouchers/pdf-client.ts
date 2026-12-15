import { createElement, type ReactElement } from 'react'
import type { DocumentProps } from '@react-pdf/renderer'
import type { VoucherSheetProps } from '@/components/gift-voucher/voucher-sheet'

/**
 * Draws the voucher PDF in the browser. React-PDF and the fonts are loaded on first use only, so they never
 * weigh on the rest of the panel, let alone the public site.
 */
export async function renderVoucherBlob(props: VoucherSheetProps): Promise<Blob> {
  const [{ pdf }, { VoucherSheet }, { registerVoucherFonts }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('@/components/gift-voucher/voucher-sheet'),
    import('@/components/gift-voucher/brand/fonts'),
  ])
  registerVoucherFonts(`${window.location.origin}/fonts/gift-voucher`)
  // VoucherSheet renders a <Document>; React-PDF's types want to see that on the element itself.
  const document = createElement(VoucherSheet, props) as unknown as ReactElement<DocumentProps>
  return pdf(document).toBlob()
}

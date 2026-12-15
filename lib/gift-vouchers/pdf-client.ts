import { createElement, type ReactElement } from 'react'
import type { DocumentProps } from '@react-pdf/renderer'
import type { VoucherSheetProps } from '@/components/gift-voucher/voucher-sheet'

/**
 * Draws a voucher PDF in the browser: the printable A4 sheet, or a single card for the preview. React-PDF and the
 * fonts are loaded on first use only, so they never weigh on the rest of the panel, let alone the public site.
 */
export async function renderVoucherBlob(props: VoucherSheetProps, what: 'sheet' | 'card'): Promise<Blob> {
  const [{ pdf }, { VoucherSheet, VoucherCardDocument }, { registerVoucherFonts }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('@/components/gift-voucher/voucher-sheet'),
    import('@/components/gift-voucher/brand/fonts'),
  ])
  registerVoucherFonts(`${window.location.origin}/fonts/gift-voucher`)
  // Both components render a <Document>; React-PDF's types want to see that on the element itself.
  const element = (what === 'sheet' ? createElement(VoucherSheet, props) : createElement(VoucherCardDocument, props)) as unknown as ReactElement<DocumentProps>
  return pdf(element).toBlob()
}

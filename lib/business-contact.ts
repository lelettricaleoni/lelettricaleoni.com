/**
 * The shop's public contact details, for what is printed or sent outside the site (gift vouchers today).
 *
 * The site's own pages still write these by hand in their components (docs/contact-details.md lists where):
 * when one changes, change it here too. The email is the domain's, never the shop's Gmail
 * (lib/contact-details.test.ts).
 */
export const BUSINESS_CONTACT = {
  address: 'Via Roma 90, 38074 Dro (TN)',
  phone: '+39 338 123 2434',
  web: 'www.lelettricaleoni.com',
  email: 'info@lelettricaleoni.com',
} as const

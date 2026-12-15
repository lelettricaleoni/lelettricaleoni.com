# Buoni regalo stampabili — piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una pagina `/manage/gift-vouchers` dove l'amministratore compone un buono regalo (noleggio o importo), lo vede in anteprima e lo stampa come PDF in millimetri esatti, 2/4/10 per foglio A4.

**Architecture:** la descrizione del buono è un tipo puro validato da `zod` (`lib/gift-vouchers/`); impaginazione e testi sono funzioni pure testate; il buono è un documento `@react-pdf/renderer` (`components/gift-voucher/`) indipendente dal pannello, così che domani giri anche sul server. La pagina del pannello legge le categorie sul server e passa tutto a un client component che genera il PDF nel browser.

**Tech Stack:** Next.js 16 (webpack), React 19, `@react-pdf/renderer` 4.9.x, `zod`, `date-fns` 4 + `@date-fns/tz`, shadcn/ui, vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-gift-vouchers-design.md`

## Global Constraints

- Nessuna migrazione, nessuna scrittura nel database: la pagina legge solo `bike_categories`.
- Codice, identificatori, commenti e testi del pannello in inglese; i testi **stampati sul buono** vivono in `messages/{it,en,de}.json` sotto la chiave `gift_voucher`.
- Nessun CDN: font `.ttf` in `public/fonts/gift-voucher/`.
- Il PDF non contiene mai l'indirizzo Gmail del negozio (vedi `lib/contact-details.test.ts`); email stampata: `info@lelettricaleoni.com`.
- Nessun testo infrastrutturale nell'interfaccia (niente «PDF generated with…»).
- Il prezzo non compare su un buono noleggio.
- Importi in centesimi interi; date di calendario come stringhe `YYYY-MM-DD`, «oggi» in `Europe/Rome`.
- `@react-pdf/renderer` solo nel chunk della pagina del pannello (import dinamico), mai nel sito pubblico.
- Margine di sicurezza del foglio: `SAFE_MARGIN_MM = 8`. A4 = 210 × 297 mm.
- Ogni sezione di `/manage` ha `layout.tsx` con `AdminShell` e `export const instant = false`.

## Review Focus

1. **Nomi e messaggi lunghi** (40/140 caratteri, parole tedesche lunghe) nella card *Mini* da 85 × 55 mm: devono ridursi o andare a capo dentro la card, mai uscirne né coprire i contatti. → test in Task 4 (`fits long German text`).
2. **Categoria senza mezza giornata o con `max_rental_days` 5**: la durata non ammessa non deve comparire né passare la validazione se arriva da uno stato vecchio del modulo (cambio di categoria dopo aver scelto 7 giorni). → test in Task 1.
3. **Scadenza attorno a mezzanotte a Roma** (23:30 del 31/12 in UTC è già l'1/1 a Roma): la data predefinita segue Roma. → test in Task 1.
4. **Copie che non riempiono l'ultimo foglio** (6 cartoline = 2 pagine, la seconda con 2 posti): niente card vuote stampate né pagine bianche. → test in Task 2.
5. **Modalità a mano con campi spenti**: un campo spento non lascia l'etichetta né la riga vuota. → test in Task 3.

---

### Task 1: descrizione del buono (`spec.ts`)

**Files:**
- Create: `lib/gift-vouchers/spec.ts`
- Test: `lib/gift-vouchers/spec.test.ts`

**Interfaces:**
- Produces:
  - `type VoucherLanguage = 'it' | 'en' | 'de'`
  - `type RentalDuration = { kind: 'afternoon' } | { kind: 'days'; days: number }`
  - `type CategoryOption = { id: string; name: string; maxRentalDays: number; hasAfternoon: boolean }`
  - `type FieldKey = 'recipient' | 'from' | 'message' | 'expiresOn' | 'issuedOn' | 'stamp' | 'contacts'`
  - `const PRESET_MESSAGES = ['birthday', 'christmas', 'anniversary', 'thanks', 'enjoy'] as const`
  - `type GiftVoucherSpec` = `z.infer<typeof giftVoucherSpecSchema>` con: `kind: 'rental' | 'amount'`, `items: { categoryId, categoryName, quantity (1–10), duration: RentalDuration }[]`, `amountCents: number | null` (500–200000), `recipient` (≤40), `from` (≤40), `message: { preset: PresetMessage } | { text: string (≤140) } | null`, `expiresOn: string | null` (`z.iso.date()`), `language: VoucherLanguage`, `fill: 'typed' | 'handwritten'`, `visible: Record<FieldKey, boolean>`
  - `giftVoucherSpecSchema` (zod) con refine: `kind === 'rental'` ⇒ almeno un item; `kind === 'amount' && fill === 'typed'` ⇒ `amountCents` presente
  - `rentalDurations(category: CategoryOption): RentalDuration[]` — afternoon prima (se `hasAfternoon`), poi giorni 1…`maxRentalDays`
  - `isDurationAllowed(category: CategoryOption, d: RentalDuration): boolean`
  - `defaultExpiresOn(now: Date): string` — oggi a Roma + 12 mesi
  - `DEFAULT_VISIBILITY: Record<FieldKey, boolean>` = tutti `true` tranne `issuedOn: false`

- [ ] **Step 1: scrivi i test**
  - `rentalDurations({ maxRentalDays: 7, hasAfternoon: true })` → 8 voci, la prima `{ kind: 'afternoon' }`, l'ultima `{ kind: 'days', days: 7 }`.
  - `rentalDurations({ maxRentalDays: 5, hasAfternoon: false })` → 5 voci, nessuna `afternoon`.
  - `isDurationAllowed(fullAlu /* max 5, no afternoon */, { kind: 'days', days: 7 })` → `false`; idem `{ kind: 'afternoon' }` → `false`.
  - `defaultExpiresOn(new Date('2026-12-31T23:30:00Z'))` → `'2028-01-01'`; `defaultExpiresOn(new Date('2026-06-15T10:00:00Z'))` → `'2027-06-15'`.
  - schema: rental senza item → errore; amount 70 € (`7000`) typed → ok; amount `null` handwritten → ok; `amountCents: 200001` → errore; recipient di 41 caratteri → errore.
- [ ] **Step 2:** `npx vitest run lib/gift-vouchers/spec.test.ts` → FAIL (modulo mancante).
- [ ] **Step 3:** implementa `spec.ts` (zod per lo schema; `@date-fns/tz` `TZDate` in `Europe/Rome` + `addYears` + `format('yyyy-MM-dd')` per la data).
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** commit `Gift vouchers: the voucher description and its rules`.

### Task 2: formati e impaginazione (`layout.ts`)

**Files:**
- Create: `lib/gift-vouchers/layout.ts`
- Test: `lib/gift-vouchers/layout.test.ts`

**Interfaces:**
- Produces:
  - `type VoucherFormat = 'large' | 'postcard' | 'mini'`
  - `type Slot = { xMm: number; yMm: number }` (angolo in alto a sinistra della card)
  - `const FORMATS: Record<VoucherFormat, { label: string; page: 'portrait' | 'landscape'; cardMm: { w: number; h: number }; slots: Slot[] }>`
    - `large`: A4 verticale, card **194 × 137**, 2 posti (colonna)
    - `postcard`: A4 **orizzontale**, card **135 × 94**, 4 posti (2 × 2)
    - `mini`: A4 verticale, card **85 × 55**, 10 posti (2 colonne × 5 righe, distanza tra righe 1,5 mm)
    - gruppo centrato nel foglio
  - `paginate(format: VoucherFormat, copies: number): Slot[][]` — una lista di posti per pagina; `copies` tra 1 e 40
  - `cropMarks(format: VoucherFormat): { x1: number; y1: number; x2: number; y2: number }[]` — segni nel margine del foglio, allineati a ogni bordo di colonna e di riga, mai dentro l'area delle card

- [ ] **Step 1: scrivi i test**
  - per ogni formato: ogni posto + `cardMm` sta dentro `[8, pageW − 8] × [8, pageH − 8]`; nessuna coppia di card si sovrappone.
  - `paginate('postcard', 6)` → 2 pagine, lunghezze `[4, 2]`; `paginate('mini', 10)` → 1 pagina da 10; `paginate('large', 1)` → `[[slot0]]`.
  - `paginate('mini', 0)` e `paginate('mini', 41)` lanciano.
  - nessun segno di `cropMarks` interseca il rettangolo di una card.
- [ ] **Step 2:** `npx vitest run lib/gift-vouchers/layout.test.ts` → FAIL.
- [ ] **Step 3:** implementa `layout.ts`.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** commit `Gift vouchers: print formats and sheet layout`.

### Task 3: testi stampati e contatti

**Files:**
- Modify: `messages/it.json`, `messages/en.json`, `messages/de.json` (nuova chiave `gift_voucher`)
- Create: `lib/business-contact.ts`, `lib/gift-vouchers/text.ts`
- Modify: `docs/contact-details.md` (riga «Buoni regalo» nella tabella di ogni dato usato)
- Test: `lib/gift-vouchers/text.test.ts`

**Interfaces:**
- Consumes: `GiftVoucherSpec`, `RentalDuration`, `PRESET_MESSAGES` (Task 1)
- Produces:
  - `type VoucherCopy = typeof import('@/messages/it.json')['gift_voucher']` con almeno: `title` («Buono regalo» / «Gift voucher» / «Geschenkgutschein»), `for`, `from`, `valid_until`, `issued_on`, `stamp`, `amount_note`, `duration.afternoon`, `duration.day_one`, `duration.day_other` (con `{n}`), `handwritten.bikes`, `handwritten.type`, `handwritten.duration`, `handwritten.value`, `presets.<PresetMessage>`
  - `BUSINESS_CONTACT = { address: 'Via Roma 90, 38074 Dro (TN)', phone: '+39 338 123 2434', web: 'www.lelettricaleoni.com', email: 'info@lelettricaleoni.com' } as const`
  - `voucherText(spec: GiftVoucherSpec, copy: VoucherCopy): VoucherText` dove `VoucherText = { title: string; recipient?: string; from?: string; items?: string[]; amount?: string; amountNote?: string; message?: string; expiresOn?: string; issuedOn?: string; stamp?: string; contacts?: string[] }` — ogni campo è **assente** se spento o (in `typed`) vuoto; in `handwritten` i campi accesi diventano `«Etichetta ______»`
  - `formatDuration(d: RentalDuration, copy: VoucherCopy): string`

- [ ] **Step 1: scrivi i test**
  - le tre lingue hanno esattamente le stesse chiavi sotto `gift_voucher` (confronto ricorsivo), e `presets` ha tutte le voci di `PRESET_MESSAGES`.
  - rental typed IT, item `2 × eMTB Front · { days: 1 }` → `items: ['2 × eMTB Front · 1 giorno']`; con `{ days: 3 }` → `'… · 3 giorni'`; in DE `{ kind: 'afternoon' }` usa `duration.afternoon` di `de.json`.
  - amount typed, `7000`, IT → `amount: '70 €'`; EN → `'€70'` (da `Intl.NumberFormat`); `amountCents: 7050` IT → `'70,50 €'`.
  - `expiresOn: '2027-12-15'` IT → contiene `15/12/2027`; EN → `15/12/2027` (formato europeo, `en-GB`); `visible.expiresOn = false` → `expiresOn` assente.
  - handwritten con `visible.recipient = false` → `recipient` assente (nessuna etichetta); handwritten rental → `items` contiene le righe `handwritten.bikes`/`type`/`duration` con `______`.
  - `contacts` contiene `info@lelettricaleoni.com` e nessuna stringa contiene `gmail`.
  - nessun item contiene `€` (il prezzo non si stampa).
- [ ] **Step 2:** `npx vitest run lib/gift-vouchers/text.test.ts` → FAIL.
- [ ] **Step 3:** aggiungi le chiavi in `messages/*.json` (traduzioni scritte, non Azure), poi `business-contact.ts` e `text.ts`. Messaggi già scritti, IT: «Buon compleanno!», «Buon Natale!», «Buon anniversario!», «Grazie di cuore!», «Buon divertimento sul Garda!»; EN e DE equivalenti.
- [ ] **Step 4:** stesso comando → PASS; `npx vitest run lib/contact-details.test.ts` → PASS.
- [ ] **Step 5:** commit `Gift vouchers: printed copy in three languages`.

### Task 4: il buono in PDF (marchio, card, foglio)

**Files:**
- Modify: `package.json`, `package-lock.json` (`@react-pdf/renderer@^4.9`)
- Create: `public/fonts/gift-voucher/Lato-Regular.ttf`, `Lato-Bold.ttf`, `Lato-Black.ttf`, `Anton-Regular.ttf`, `OFL.txt`
- Create: `docs/brand/README.md`, `docs/brand/sources/…` (vedi spec, «Materiali del marchio»; esclusi `Iban corretto.pdf`, i duplicati raster del logo, `Come usare Pompa.pdf`, le bozze raster)
- Create: `components/gift-voucher/brand/fonts.ts`, `logo.tsx`, `ribbon.tsx`, `bolt.tsx`, `wrench.tsx`, `wedges.tsx`
- Create: `components/gift-voucher/voucher-card.tsx`, `components/gift-voucher/voucher-sheet.tsx`
- Test: `components/gift-voucher/voucher-sheet.test.tsx`

**Interfaces:**
- Consumes: Task 1–3.
- Produces:
  - `registerVoucherFonts(baseUrl: string): void` — idempotente; `baseUrl` è `''` nel browser (URL `/fonts/gift-voucher/…`) e un percorso di file nei test/server
  - `type VoucherStyle = 'classic' | 'full'`
  - `VoucherCard(props: { text: VoucherText; format: VoucherFormat; style: VoucherStyle; code?: string })` — un `View` React-PDF di `cardMm`; `code` accettato e oggi non mostrato
  - `VoucherSheet(props: { spec: GiftVoucherSpec; copy: VoucherCopy; format: VoucherFormat; style: VoucherStyle; copies: number })` — il `Document`, una `Page` A4 per ogni elemento di `paginate`, card nei posti, `cropMarks` sul margine
  - file PDF: titolo del documento = `copy.title`

Gli elementi del marchio si estraggono dai PDF in `docs/brand/sources/` (PyMuPDF in un venv fuori dal progetto: `get_svg_image`/`get_drawings`), si ripuliscono e si trascrivono in componenti `Svg`/`Path`/`LinearGradient`/`ClipPath`; il logo dall'SVG di `public/svg/LogoLelettrica_full.svg`. Stile *classic* e *full* come da spec («Grafica»). Il testo si riduce per stare nella card (`fontSize` scelto dalla lunghezza, `maxLines` dove serve).

- [ ] **Step 1: scrivi i test** (`renderToBuffer` in vitest, ambiente node)
  - per ogni `format × style × kind × fill`: il buffer inizia con `%PDF`, il numero di oggetti `/Type /Page` (non `/Pages`) è uguale a `paginate(format, copies).length`; con `copies: 6, format: 'postcard'` → 2.
  - `/MediaBox` di ogni pagina: A4 (595.28 × 841.89 punti, scambiati per `postcard`).
  - il PDF non contiene oggetti immagine (`/Subtype /Image`): logo e grafiche restano vettoriali.
  - `fits long German text`: `mini`, DE, recipient e from di 40 caratteri, message di 140 → il render non lancia e la pagina resta una (nessun overflow che aggiunge pagine).
- [ ] **Step 2:** `npx vitest run components/gift-voucher/voucher-sheet.test.tsx` → FAIL.
- [ ] **Step 3:** installa la libreria, aggiungi font e sorgenti del marchio, estrai e trascrivi gli elementi, implementa card e foglio.
- [ ] **Step 4:** stesso comando → PASS. Poi genera un PDF per formato e stile in una cartella fuori dal progetto e guardalo renderizzato (PyMuPDF → PNG): logo nitido, card dentro i segni, niente testo tagliato.
- [ ] **Step 5:** commit `Gift vouchers: brand elements, card and printable sheet`.

### Task 5: la pagina del pannello

**Files:**
- Create: `app/manage/gift-vouchers/layout.tsx` (come `app/manage/customers/layout.tsx`)
- Create: `app/manage/gift-vouchers/page.tsx`
- Create: `components/admin/gift-voucher-builder.tsx` (client: modulo + anteprima + pulsanti)
- Create: `components/admin/gift-voucher-print-guide.tsx` (guida illustrata, `Collapsible`)
- Create: `lib/gift-vouchers/pdf-client.ts` (client: `renderVoucherBlob(props): Promise<Blob>` con import dinamico di `@react-pdf/renderer` e dei componenti)
- Modify: `components/admin/admin-sidebar.tsx` (voce `Gift vouchers`, icona `Gift`, dopo `Customers`)

**Interfaces:**
- Consumes: Task 1–4; `getAdminUser` da `@/lib/supabase/server`; `db`, `bikeCategories` da `@/lib/db`.
- Produces: la rotta `/manage/gift-vouchers`.

Server: `getAdminUser()` o `redirect('/manage/login')`; legge `bike_categories` ordinate per `displayOrder` e le mappa in `CategoryOption[]` (`hasAfternoon = afternoonPrice !== null`); importa le tre `gift_voucher` da `messages/*.json` e le passa come `Record<VoucherLanguage, VoucherCopy>`. Client: stato del modulo inizializzato con `DEFAULT_VISIBILITY`, `defaultExpiresOn(new Date())`, lingua `it`, formato `postcard`, stile `classic`, 1 copia; validazione con `giftVoucherSpecSchema.safeParse` prima di ogni render; anteprima = `<iframe>` sul blob URL, rigenerata con debounce di 400 ms (revoca l'URL precedente); *Print* chiama `iframe.contentWindow.print()`; *Download PDF* con nome `gift-voucher-<kind>-<format>.pdf`. Cambiando categoria, una durata non più ammessa (`isDurationAllowed`) torna a 1 giorno. In modalità a mano i campi di valore si disattivano. Componenti shadcn già presenti: `Tabs`, `Select`, `Input`, `Textarea`, `Switch`, `Calendar`+`Popover`, `ToggleGroup`, `Button`, `Card`, `Collapsible`.

- [ ] **Step 1:** `npx vitest run lib/admin-layouts.test.ts` dopo aver creato la cartella con `page.tsx` → deve PASSARE solo con il `layout.tsx` (verifica che fallisca senza).
- [ ] **Step 2:** implementa pagina, builder, guida, client PDF e voce di menu.
- [ ] **Step 3:** `npm run typecheck && npm run lint && npm test` → tutto verde.
- [ ] **Step 4:** verifica nel browser (dev server, Playwright, utente admin): la voce compare nel menu; il buono noleggio con due righe si aggiorna nell'anteprima; cambiare lingua cambia i testi; spegnere *Valid until* lo toglie; *Mini* × 12 dà 2 pagine; nessun errore in console.
- [ ] **Step 5:** commit `Gift vouchers: the admin page`.

### Task 6: chiusura

- [ ] **Step 1:** `npm run build` (webpack) → riuscita. Confronta la dimensione dei chunk di `/[lang]` con la build di `main`: invariata (React-PDF solo nel chunk di `/manage/gift-vouchers`).
- [ ] **Step 2:** appendi le decisioni non ovvie a `docs/ai/journal/.notes` (Anton al posto di Haettenschweiler, nessun salvataggio per scelta, formati).
- [ ] **Step 3:** commit dei soli file del lavoro (`git status` prima). **Nessun push**: Kevin conferma prima di GitHub e produzione.

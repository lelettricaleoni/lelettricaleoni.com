# Buoni regalo stampabili dal pannello — disegno

> Stato: disegno concordato con Kevin il 2026-12-15; via allo sviluppo data da Kevin lo stesso giorno. Push e produzione solo dopo la sua conferma.
> Branch `feat/buoni-regalo`, basato su `main`: deve poter andare in produzione da solo, senza nulla di `staging`
> (prenotazioni online, Stripe).

## Perché

Kevin vende buoni regalo al banco: un genitore che regala al figlio il noleggio di due eMTB Front, qualcuno che regala
70 € da spendere in negozio. Oggi il buono non ha un supporto suo. Kevin vuole crearlo dal pannello, vederlo mentre lo
compila e stamparlo, con la grafica del negozio. Il buono diventa valido perché lui ci mette **timbro, firma e lo
scontrino**, e a volte scrive a mano la data di rilascio: queste cose restano sue e il sito non le gestisce.

Il momento conta (dicembre): serve presto, quindi questa prima versione **non salva niente**.

## Obiettivi

- Una pagina `/manage/gift-vouchers` dove Kevin compone un buono, lo vede in anteprima e lo stampa.
- Due contenuti: **noleggio** (una o più righe categoria × numero di bici × durata) e **importo** (una cifra libera).
- Due modalità di compilazione: **dal sito** (i dati sono stampati) e **a mano** (al posto dei dati, righe vuote da
  riempire a penna, per tenere una scorta di buoni già stampati).
- Grafica fedele al marchio, presa dai materiali stampati del negozio (vedi «Grafica»).
- Stampa precisa al millimetro, su carta o cartoncino, con più buoni per foglio A4 e segni di taglio.
- Una guida illustrata alla stampa, nella pagina stessa.
- Lingua del buono a scelta: italiano, inglese, tedesco.

## Non obiettivi (per ora)

- **Nessun salvataggio**: niente tabella, niente codice univoco, niente elenco dei buoni emessi, niente riscatto al
  banco. Quindi **nessuna migrazione** del database.
- Nessuna vendita online e niente Stripe.
- Nessun invio per email.

## Anti-obiettivi

- Un buono che stampato esce con margini o scala diversi da quelli previsti, e il taglio finisce dentro il disegno.
- Un PDF che mostra l'indirizzo Gmail del negozio (vietato: `lib/contact-details.test.ts`).
- Testi infrastrutturali nell'interfaccia («generato con react-pdf» e simili: regola in `CLAUDE.md`).
- Il prezzo stampato su un buono noleggio: è un regalo, il valore non si mostra.

## Il futuro di cui tenere conto (non si costruisce ora)

Kevin ha detto due passi successivi: **salvare i buoni nel database** per validarli e segnarli come usati, e poi
**venderli dal sito pubblico con Stripe**. Il disegno di oggi deve rendere quei passi un'aggiunta, non una riscrittura:

- La descrizione di un buono (`GiftVoucherSpec`, sotto) è un tipo puro con il suo schema `zod`: lo stesso schema
  valida domani l'input di una Server Action che salva, o il carrello di un acquisto.
- Il buono è un componente PDF puro, `(spec, opzioni) → pagine`, senza dipendenze dal pannello: domani lo stesso
  componente si genera **sul server** (`renderToBuffer`) per allegarlo all'email dopo il pagamento.
- La card ha già un posto per un **codice** (e il suo QR) che oggi non si mostra: quando i buoni avranno un codice,
  si passa la prop e la grafica non cambia.

## Approcci considerati

| | Come | Pro | Contro |
|---|---|---|---|
| **A. HTML + stampa del browser** | Il buono è un componente React/Tailwind, si stampa con `window.print()` e CSS `@page` | Nessuna libreria, anteprima istantanea, stessi strumenti del sito | La finestra di stampa applica margini, intestazioni e «adatta alla pagina» in modo diverso per browser: su un foglio da tagliare in quattro, pochi millimetri spostano il taglio dentro il disegno. Per l'email futura servirebbe un browser headless sul server (VM con 2 core) |
| **B. PDF con `@react-pdf/renderer`** *(scelto)* | Il buono è un `Document` React che produce un PDF in millimetri; l'anteprima è lo stesso PDF | Dimensioni esatte, segni di taglio, stampa uguale ovunque «a dimensioni effettive»; lo stesso componente gira sul server per l'email futura; logo e grafiche restano vettoriali (`Svg`, `Path`, `LinearGradient`, `ClipPath` supportati) | Una libreria in più; anteprima con un ritardo (~0,5 s, con debounce); i font vanno registrati come file |
| C. Modelli SVG riempiti a mano | Un file SVG per modello con segnaposti di testo | Grafica disegnabile in un editor | Un terzo modo di disegnare, testo che non va a capo, nessun vantaggio su B |

Kevin ha lasciato a Claude la scelta del come: **B**, perché precisione di stampa e riuso futuro sono le due cose
chieste. `@react-pdf/renderer` 4.9.x dichiara compatibilità con React 19.

## Cosa si compila

Il modulo sta a sinistra (o sopra, su schermi stretti), in tre passi numerati (cosa regala, cosa c'è scritto, come si
stampa); l'anteprima a destra mostra **un buono solo**, grande, oppure il foglio A4 intero. Stampa e download usano
sempre il foglio.

**Contenuto** (`kind`):
- `rental` — righe ripetibili, almeno una: *categoria* × *numero di bici* (1–10) × *durata*.
  - Le categorie arrivano da `bike_categories` (nome, `max_rental_days`, `afternoon_price`), lette sul server della
    pagina: una categoria nuova compare da sola. I nomi delle categorie sono marchi e restano non tradotti
    («eMTB Front», «City eBike»).
  - Durata: *mezza giornata* (solo se la categoria ha `afternoon_price`), poi da 1 a `max_rental_days` giorni.
  - Stampato, per esempio: `2 × eMTB Front · 1 giorno`.
- `amount` — un importo in euro, intero o con centesimi, tra 5 € e 2.000 € (limiti per evitare errori di battitura),
  conservato in **centesimi interi**. Stampato grande («70 €», formattato per lingua con `Intl.NumberFormat`), con
  una riga «da usare per noleggi, riparazioni e acquisti in negozio».

**Campi comuni**, ciascuno con un interruttore *stampa / non stampare*:

| Campo | Default | Note |
|---|---|---|
| Per (destinatario) | vuoto, stampato | Testo libero, max ~40 caratteri |
| Da parte di | vuoto, stampato | Testo libero, max ~40 caratteri |
| Messaggio | «nessuno» | Scelta da un elenco di messaggi già scritti (compleanno, Natale, anniversario, grazie, generico «Buon divertimento sul Garda!») **oppure** testo libero (max ~140 caratteri). I messaggi già scritti sono tradotti nelle tre lingue |
| Valido fino al | oggi (Europe/Rome) + 12 mesi, stampato | Data scelta con il calendario del pannello; si può togliere dalla stampa |
| Data di rilascio | non stampata | Se accesa, stampa solo «Data di rilascio ______» da scrivere a mano: la data la scrive Kevin |
| Timbro e firma | stampato | Un riquadro vuoto con l'etichetta |
| Contatti | stampato | Indirizzo, telefono, sito ed email del negozio (vedi sotto) |

Un campo stampato ma lasciato vuoto non lascia un buco: in modalità *dal sito* semplicemente non compare.

**Modalità a mano**: i campi accesi si stampano come etichetta più riga vuota («Per ______»). Per il noleggio:
«N° bici ____ Tipo ____________ Durata ________»; per l'importo: «Valore € ______». In questa modalità i valori
digitati nel modulo sono ignorati (i campi del modulo si disattivano).

**Lingua del buono**: italiano, inglese, tedesco. Cambia tutti i testi stampati (etichette, durate, messaggi già
scritti, formato di data e valuta), non il pannello, che resta in inglese.

## Grafica

Fonte: lo zip dei materiali del negozio (volantini, poster, biglietti da visita, banner 2021–2026). Elementi ricorrenti:

- Colori: blu `#366DA1`, viola `#795F91`, grigio scuro `#3D3D3B` (già token del sito: `--color-brand-*`), grigi chiari
  `#F0F0F0`/`#DADADA` per gli sfondi.
- Il logo con il gradiente blu→viola (già in `public/svg/LogoLelettrica_full.svg`), il fulmine, l'ingranaggio con la
  chiave, il **nastro scuro con le punte a coda di rondine** («eBIKE RENTAL & SERVICES»), la **chiave inglese grigia
  in trasparenza**, i **cunei grigi in diagonale** sullo sfondo, l'icona degli attrezzi incrociati.
- Font: **Lato** (Regular/Bold/Black) per i testi, **Haettenschweiler** per titoli e nastri. Haettenschweiler è un font
  Microsoft che non si può incorporare in un PDF distribuito: si sostituisce con un condensato libero (OFL) visivamente
  vicino, **Anton** come prima scelta da confrontare con l'originale; Lato è OFL. I file `.ttf` stanno nel repository
  (nessun CDN: regola di `CLAUDE.md`) e si registrano con `Font.register`.

Gli elementi vettoriali si estraggono dai PDF sorgente (PyMuPDF, `page.get_svg_image()` e `get_drawings()`), si
ripuliscono e diventano **componenti React-PDF** (`Svg`/`Path`), uno per elemento. Il logo si trascrive dall'SVG già nel
sito. Verifica: ogni elemento resta vettoriale nel PDF (nessun raster).

**Due disegni, ognuno bianco o a colori** (rivisto con Kevin il 2026-12-15, dopo la prima versione: «Classico» e
«Pieno» erano lo stesso disegno con due fondi, e i testi erano piccoli e tutti uguali). Kevin ha voluto tenerli entrambi:

- **Biglietto** (`ticket`) — il buono come un biglietto: a sinistra il regalo, grande; a destra, dietro una
  perforazione, la matrice del negozio con scadenza, data di rilascio e un cerchio per timbro e firma.
- **Poster** (`poster`) — il poster dei prezzi 2026 in piccolo: logo grande, il regalo nei due colori del poster
  (quante bici in viola, quale bici in blu), la chiave chiara dietro, il telefono nell'etichetta viola inclinata.

La versione a colori mette il gradiente blu→viola sotto il regalo e consuma molto inchiostro (lo dice la guida).

**Tipografia.** Anton per il regalo (il più grande possibile nello spazio che resta) e per le date, Lato per il resto.
Ogni card è un **budget verticale**: logo, etichetta, nomi e contatti prendono il loro spazio, il regalo si adatta a
quello che resta (`rentalHero` in `components/gift-voucher/cards/parts.tsx`), le durate stanno o tutte accanto o tutte
sotto la propria bici e non superano mai i tre quarti della sua altezza, e il messaggio personale si rimpicciolisce
invece di essere tagliato (`fitText`). Anton disegna oltre l'interlinea 1,15: si usa 1,32 (`ANTON_LINE`).

## Formati e stampa

Tre formati, tutti su foglio A4, con **segni di taglio** fuori dalla card e un **margine di sicurezza** di almeno 8 mm
dal bordo del foglio (le stampanti di casa non stampano fino al bordo). Le misure esatte si fissano nel codice con queste
regole: stessa proporzione per tutte le card dello stesso formato, card ≤ alle misure indicate, nessuna sovrapposizione.

| Formato | Card circa | Per foglio A4 | Uso |
|---|---|---|---|
| Grande | A5 (210 × 148 mm) ridotto quanto serve ai margini | 2 | Da consegnare così, o in busta C5 |
| Cartolina | ~ 135 × 95 mm | 4 | Il formato standard, in busta C6 |
| Mini | 85 × 55 mm (biglietto da visita) | 10 | Da portafoglio |

- **Copie**: Kevin sceglie quante copie (1–40); il PDF riempie i posti del foglio e aggiunge pagine. Ogni copia è
  identica (oggi non c'è un codice per copia). Esempio: Cartolina × 6 = 2 pagine, la seconda con 2 posti occupati.
- **Taglio**: segni agli angoli, fuori dalle card, per taglierina; oppure il **contorno di ogni card** tratteggiato, per
  chi taglia con le forbici (chiesto da Kevin il 2026-12-15).
- **Stampa**: due pulsanti, *Stampa* (apre il PDF nella finestra di stampa del browser) e *Scarica PDF*.
  Il nome del file dice cosa è (`buono-regalo-noleggio-cartolina.pdf`).
- **Fronte/retro**: no, solo fronte. (Un retro con le istruzioni per prenotare richiede l'allineamento della
  stampante fronte/retro, che a casa sbaglia di qualche millimetro.)

## Guida alla stampa (nella pagina)

Un pannello pieghevole sotto l'anteprima, con piccole illustrazioni SVG (stile icone del pannello, nessuna foto):

1. **Carta**: carta normale per una prova; per il buono vero cartoncino **200–250 g/m²**, opaco o satinato. Controlla
   il peso massimo nel manuale della stampante e usa il vassoio posteriore o manuale se c'è.
2. **Impostazioni**: «Dimensioni effettive» / «100 %», **mai** «Adatta alla pagina»; orientamento come nel PDF;
   qualità alta; tipo di carta «cartoncino» o «carta pesante».
3. **Prima una prova** su carta normale, da sovrapporre al cartoncino controluce.
4. **Taglio**: taglierina o cutter con riga metallica, seguendo i segni agli angoli; oppure forbici, seguendo il
   contorno stampato.
5. Le versioni a colori usano molto inchiostro: su una stampante di casa conviene quella bianca.

I testi della guida sono in inglese come il resto del pannello.

## Dove sta nel pannello

Nuova voce **Gift vouchers** (icona `Gift` di lucide) nel gruppo **Bikes** di `components/admin/admin-sidebar.tsx`,
subito dopo *Customers*. Quando arriverà la vendita online si valuterà un gruppo «Sales».

La sezione ha il suo `app/manage/gift-vouchers/layout.tsx` con `AdminShell` (regola in `docs/ai/STATE.md`: senza, i
`toast` spariscono; `lib/admin-layouts.test.ts` lo impone). La pagina è protetta come le altre di `/manage`.

## Struttura del codice (proposta)

- `lib/gift-vouchers/spec.ts` — `GiftVoucherSpec` e lo schema `zod`: `kind`, righe del noleggio (`categoryId`,
  `categoryName`, `quantity`, `duration: 'afternoon' | { days: n }`), `amountCents`, `recipient`, `from`, `message`
  (`{ preset: id } | { text }`), `expiresOn` (stringa `YYYY-MM-DD`), `language`, `fill: 'typed' | 'handwritten'`,
  `style`, visibilità dei campi. Funzioni pure: durate ammesse per una categoria, scadenza di default (con
  `@date-fns/tz`, «oggi» in `Europe/Rome`), testo di una riga.
- `lib/gift-vouchers/layout.ts` — i formati (misure in mm, posti per foglio, posizione di ogni posto) e il calcolo delle
  pagine per *n* copie. Puro e testato.
- `lib/gift-vouchers/messages.ts` *oppure* una chiave `gift_voucher` in `messages/{it,en,de}.json` — i testi stampati.
  Preferenza: `messages/*.json`, come il resto dei testi in lingua (skill `i18n`); la pagina del pannello passa al
  client le tre traduzioni di quella sola chiave.
- `lib/business-contact.ts` — telefono, indirizzo, sito, email visibile (`info@`) usati dal buono. Oggi i contatti
  sono sparsi nei componenti (`docs/contact-details.md`): non si migrano gli altri ora, ma si aggiunge la riga del
  buono a quel documento.
- `components/gift-voucher/` — componenti React-PDF: `brand/` (logo, nastro, fulmine, chiave, cunei, font),
  `voucher-card.tsx` (una card, dati una `spec`, un formato, uno stile e il `code` opzionale non usato),
  `voucher-sheet.tsx` (il `Document` con le pagine, i posti e i segni di taglio). Nessun import da `components/admin`.
- `app/manage/gift-vouchers/page.tsx` (server: legge le categorie) e un client component per modulo, anteprima e
  pulsanti. React-PDF si carica solo nel browser (import dinamico): non deve entrare nel bundle del server della pagina
  né in quello del sito pubblico.

## Materiali del marchio nel repository

Kevin ha proposto di tenere i materiali nel progetto. In `docs/brand/`:
- `sources/`: i PDF e SVG vettoriali (logo, biglietti da visita, volantini, poster, banner). **Esclusi**: `Iban
  corretto.pdf` (dato bancario, non grafica), i JPG/PNG duplicati del logo, `Come usare Pompa.pdf`, le bozze raster.
- `README.md`: colori, font, elementi e da quale file vengono.

`docs/` non è servito al pubblico, quindi i vecchi volantini con l'indirizzo Gmail non violano
`lib/contact-details.test.ts` (che guarda `app`, `components`, `lib`, `messages`, `public`).

## Verifica

- Unit (`vitest`): schema e durate (mezza giornata solo dove esiste; massimo per categoria), scadenza di default
  attorno a mezzanotte di Roma, impaginazione (posti, pagine per *n* copie, nessuna card oltre il margine di
  sicurezza), visibilità dei campi.
- Render: `renderToBuffer` del documento in Node per ogni combinazione formato × stile × contenuto × modalità; il PDF
  ha il numero di pagine atteso, le dimensioni A4, e il testo atteso (estratto dal PDF), e **non** contiene
  `@gmail.com`.
- A occhio: Kevin stampa una prova per formato su carta normale e la confronta col cartoncino (fa parte della consegna).
- Bundle: la home e `/[lang]/*` non crescono (React-PDF solo nel chunk della pagina del pannello).

## Lasciato a chi costruisce

Le misure esatte dei formati entro le regole sopra; la disposizione fine della card; quanti messaggi già scritti
(almeno 5); come si mostra l'anteprima (iframe con il blob del PDF è la via più semplice); l'icona per ogni
illustrazione della guida.

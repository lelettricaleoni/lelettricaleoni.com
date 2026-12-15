# Grafica del negozio

I file originali della grafica di Lelettrica (dallo zip «loghi» di Kevin, dicembre 2026), tenuti qui come
riferimento per tutto ciò che si stampa o si disegna: buoni regalo oggi, altro domani.

## Cosa c'è

| Cartella | Contenuto |
|---|---|
| `sources/logo/` | il logo vettoriale (PDF originale e tre SVG; `LogoLelettrica-Aggiornato.svg` è quello usato nel codice) |
| `sources/business-cards/` | biglietto da visita 2026 |
| `sources/flyers/` | poster 2026 |
| `sources/banners/` | pubblicità U-Lake, fonte di chiave inglese, fulmine, ingranaggio, nastro e spicchi |
| `tools/extract_shapes.py` | estrae quei pezzi in `components/gift-voucher/brand/shapes.generated.ts` |

Lasciati fuori apposta: i dati bancari, i duplicati raster dei vettoriali e le istruzioni della pompa, e **ogni file
che porta l'indirizzo Gmail del negozio**: il repository è pubblico, e quell'indirizzo non deve uscire
(`docs/contact-details.md`). Per questo mancano il banner 2022, il biglietto 2021 e volantino e poster 2023; nella
pubblicità U-Lake il testo dell'indirizzo è stato tolto (solo il testo: la grafica è identica, e le forme estratte
sono uguali byte per byte). Gli originali interi stanno in `temp/brand-originals/`, fuori da git. Prima di
aggiungere qui un PDF, cercarci dentro «gmail».

## Elementi e colori

- Blu `#366DA1`, viola `#795F91` (sono `brand-blue` e `brand-purple` del sito), scuro `#3D3D3B`, grigi chiari
  `#F0F0F0` e `#DADAD9`.
- Il logo: «Lelettrica» con la grande T sfumata dal blu al viola, il fulmine, l'ingranaggio con la chiave e il
  nastro scuro «eBIKE RENTAL & SERVICES».
- Dai volantini: il nastro scuro con le code a coda di rondine per i titoli, gli spicchi grigi in diagonale,
  la chiave inglese incrociata in grigio come filigrana, la fascia scura in basso con i contatti.
- Caratteri: Lato per il testo; per i titoli i volantini usano Haettenschweiler, che è di Microsoft e non si può
  incorporare in un PDF che diamo ai clienti, quindi nel codice c'è **Anton** (OFL, stessa famiglia di
  caratteri stretti e pesanti). Entrambi in `public/fonts/gift-voucher/` con le licenze.

## Rigenerare le forme

Serve PyMuPDF (`pip install pymupdf`), in un ambiente virtuale fuori dal progetto:

```
python -I docs/brand/tools/extract_shapes.py
```

Le forme del banner si prendono per indice da `page.get_drawings()`: se si cambia il PDF sorgente, gli indici di `PDF_ELEMENTS`
vanno ricontrollati guardando il risultato, non solo che lo script finisca.

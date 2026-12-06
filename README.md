# 911 GT3 RS — Alessio Nichetti

Sito vetrina in stile editoriale (nero, bianco, grigio ghiaccio e rosso) dedicato alla 911 GT3 RS (992) grigio ghiaccio, con cofano in carbonio a filetti rossi, cerchi neri e pinze gialle.

**Design e sviluppo: Alessio Nichetti**

## Cosa contiene
- **Hero video** notturno 1080p (generato con Higgsfield)
- **Modello 3D reale** (GLB, ~3 MB, texture PBR) con **6 inquadrature** guidate dallo scroll: muso, profilo, ruote, ala, dall'alto, giro completo
- **Configuratore 3D** a 10 tinte: si ricolora solo la carrozzeria (carbonio, ruote e filetti restano)
- **Foto 4K** (upscale) nella galleria dettagli
- Prestazioni ufficiali con contatori animati: 525 CV, 465 Nm, 0–100 in 3,2 s, 296 km/h, 9.000 giri, 860 kg di deportanza a 285 km/h
- Animazioni allo scroll: silhouette dall'alto con banda scorrevole, manifesto parola per parola, contagiri

## Struttura
- `index.html`, `style.css`, `main.js` (Three.js 0.160 da CDN)
- `media.js`: indirizzi di immagini, video e modello 3D sul CDN di Higgsfield

## Avvio
Nessuna build: `npx serve .` oppure GitHub Pages / Vercel come sito statico.

## Nota
Progetto dimostrativo, non affiliato a Dr. Ing. h.c. F. Porsche AG. Porsche, 911 e GT3 RS sono marchi dei rispettivi proprietari. Immagini, video e modello 3D generati con IA.

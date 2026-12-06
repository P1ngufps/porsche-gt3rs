# 911 GT3 RS — Alessio Nichetti

Sito vetrina editoriale (bianco e nero, accento rosso #e3202c) dedicato alla 911 GT3 RS (992).

**Design e sviluppo: Alessio Nichetti**

## Stack
HTML + CSS + JS vanilla, nessuna build. GSAP 3.13 (ScrollTrigger, SplitText) + Lenis nello stesso ticker; Three.js 0.160 con **un solo renderer WebGL** condiviso (sezione camere + configuratore), HDRI Poly Haven «Studio Small 09» (CC0), vernice MeshPhysicalMaterial con clearcoat, ombra a contatto calcolata una volta, pavimento riflettente (desktop).

## File
- `index.html` (generato da `index.src.html` con `node tools/build-html.mjs`: inserisce i `<picture>` AVIF/WebP responsive)
- `style.css`, `main.js` (UI, scroll, animazioni), `scene.js` (3D), `audio.js` (suono motore)
- `assets/`: `gt3rs-stemmi.glb`, `hdr/`, `img/` (800–4096 px, WebP + AVIF; hero 4K generato con Higgsfield), `video/` (clip hero animata con Higgsfield, 1080p e 720p), `audio/` (campione motore generato con Higgsfield), `fonts/` (Michroma, Manrope in locale)

## Crediti
Modello 3D: “Porsche GT3 RS” di Black Snow (Sketchfab), CC BY 4.0, ottimizzato per il web (con stemmi). HDRI: Poly Haven, CC0.
Progetto dimostrativo, non affiliato a Dr. Ing. h.c. F. Porsche AG. Immagini e video generati con IA.

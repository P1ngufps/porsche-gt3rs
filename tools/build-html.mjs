// Sostituisce i segnaposto {{pic chiave | sizes | alt | classe | eager}} di index.src.html con <picture> AVIF/WebP responsive.
// Uso: node tools/build-html.mjs   (legge index.src.html, scrive index.html)
import fs from 'node:fs';
const IMG = {
  night:{w:4096,h:2294,ws:[800,1600,2560,4096]}, rear:{w:4096,h:2294,ws:[800,1600,2560,4096]},
  wheel:{w:4096,h:2294,ws:[800,1600,2560,4096]}, studio:{w:4096,h:2294,ws:[800,1600,2560,4096]},
  top:{w:4096,h:2294,ws:[800,1600,2560,4096]}, profile:{w:4096,h:1738,ws:[800,1600,2560,4096]},
  interior:{w:2752,h:1536,ws:[800,1600,2560]}, poster:{w:1920,h:1080,ws:[800,1600]},
};
const set = (k, ext) => IMG[k].ws.map(w => `assets/img/${k}-${w}.${ext} ${w}w`).join(', ');
const pic = (k, sizes, alt, cls = '', eager = '') => {
  const i = IMG[k], fallback = `assets/img/${k}-${i.ws.includes(1600) ? 1600 : i.ws.at(-1)}.webp`;
  return `<picture><source type="image/avif" srcset="${set(k, 'avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set(k, 'webp')}" sizes="${sizes}"><img${cls ? ` class="${cls}"` : ''} src="${fallback}" srcset="${set(k, 'webp')}" sizes="${sizes}" width="${i.w}" height="${i.h}" alt="${alt}" ${eager === 'eager' ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"'}></picture>`;
};
const src = fs.readFileSync(new URL('../index.src.html', import.meta.url), 'utf8');
const out = src.replace(/\{\{pic ([^}]+)\}\}/g, (_, a) => pic(...a.split('|').map(s => s.trim())));
fs.writeFileSync(new URL('../index.html', import.meta.url), out);
console.log('index.html scritto,', out.length, 'byte');

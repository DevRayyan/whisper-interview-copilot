// Builds the Whisper brand SVGs. The wordmark is converted to outlines so it renders
// the same everywhere (GitHub README images cannot load web fonts).
import opentype from 'opentype.js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const buf = readFileSync(new URL('./GoogleSans-700.woff', import.meta.url))
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))

const SIZE = 28
const BASE = 34
const TEXT_X = 54

const word = font.getPath('Whisper', TEXT_X, BASE, SIZE, { kerning: true })
const wordWidth = font.getAdvanceWidth('Whisper', SIZE, { kerning: true })

// A round "ear" holding a sound wave, with a small answer card at the corner.
const bars = [
  [24, 14],
  [34, 30],
  [44, 44],
  [54, 26],
  [64, 12],
]

function mark(id, c) {
  const wave = bars
    .map(([cx, h]) => `<rect x="${cx - 3.2}" y="${44 - h / 2}" width="6.4" height="${h}" rx="3.2" fill="#FFFFFF"/>`)
    .join('\n    ')
  return `<defs><clipPath id="${id}"><circle cx="44" cy="44" r="34"/></clipPath></defs>
  <g clip-path="url(#${id})">
    <rect x="0" y="0" width="90" height="30" fill="${c.l1}"/>
    <rect x="0" y="30" width="90" height="16" fill="${c.l2}"/>
    <rect x="0" y="46" width="90" height="50" fill="${c.l3}"/>
  </g>
  <circle cx="44" cy="44" r="34" fill="none" stroke="${c.ink}" stroke-width="5"/>
  <g>
    ${wave}
  </g>
  <rect x="58" y="58" width="28" height="26" rx="7" fill="${c.badge}" stroke="${c.ink}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M72 64 L74.2 69.8 L80 72 L74.2 74.2 L72 80 L69.8 74.2 L64 72 L69.8 69.8 Z" fill="${c.accent}"/>`
}

const light = { ink: '#111827', l1: '#CCFBF1', l2: '#2DD4BF', l3: '#0F766E', accent: '#0F766E', badge: '#FFFFFF' }
const dark = { ink: '#F9FAFB', l1: '#CCFBF1', l2: '#2DD4BF', l3: '#14B8A6', accent: '#2DD4BF', badge: '#111827' }

function logo(c, id) {
  const w = Math.ceil(TEXT_X + wordWidth + 3)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 50" width="${w * 4}" height="200" fill="none" role="img" aria-label="Whisper">
  <title>Whisper</title>
  <g transform="translate(-1 -1) scale(0.56)">
  ${mark(id, c)}
  </g>
  <path d="${word.toPathData(2)}" fill="${c.ink}"/>
</svg>
`
}

function icon(c, id, bg, border) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256" fill="none" role="img" aria-label="Whisper">
  <title>Whisper</title>
  <rect width="64" height="64" rx="14" fill="${bg}"/>
  <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="13.25" fill="none" stroke="${border}" stroke-opacity="0.14" stroke-width="1.5"/>
  <g transform="translate(7 7) scale(0.56)">
  ${mark(id, c)}
  </g>
</svg>
`
}

mkdirSync(new URL('../public/brand/', import.meta.url), { recursive: true })
const out = (f, s) => writeFileSync(new URL('../public/brand/' + f, import.meta.url), s)
out('whisper-logo.svg', logo(light, 'w1'))
out('whisper-logo-light.svg', logo(dark, 'w2'))
out('whisper-icon.svg', icon(light, 'w3', '#FFFFFF', '#111827'))
writeFileSync(new URL('../public/favicon.svg', import.meta.url), icon(light, 'w4', '#FFFFFF', '#111827'))
console.log('logos written')

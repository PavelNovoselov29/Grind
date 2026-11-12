// =============================================================
//  Sestaví screenshoty pro App Store z reálných snímků appky.
//  Snímek obrazovky prohlížeče → výřez sloupce appky → tmavé plátno
//  s titulkem nahoře. Výstup je přesně v rozměrech, které Apple žádá.
// =============================================================
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'

const SRC = process.argv[2]
const OUT = process.argv[3]
fs.mkdirSync(OUT, { recursive: true })

// Snímky z 1.0.18 jsou fotené rovnou ve viewportu sloupce appky
// (448×735 při devicePixelRatio 3), takže výřez je celý obrázek.
// Použití: node store/make-shots.mjs store/raw-1.0.18 store/shots
const CROP = { left: 0, top: 0, width: 1344, height: 2205 }

// Rozměry, které App Store přijímá pro iPhone.
const SIZES = [
  { name: '69', w: 1320, h: 2868 },
  { name: '67', w: 1290, h: 2796 },
]

const SHOTS = [
  { file: 'home.png', line1: 'Your next workout.', line2: 'One tap away.' },
  { file: 'workout.png', line1: 'Log every set.', line2: 'Beat last time.' },
  { file: 'unilateral.png', line1: 'Left and right,', line2: 'logged apart.' },
  { file: 'split.png', line1: 'Build your split.', line2: 'Your order.' },
  { file: 'ranks.png', line1: 'Every workout', line2: 'climbs a rank.' },
  { file: 'tutorial.png', line1: 'New here?', line2: 'It shows you how.' },
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

async function build(shot, size, index) {
  const { w, h } = size
  // Titulek nahoře, pod ním snímek appky.
  const padX = Math.round(w * 0.085)
  const shotW = w - padX * 2
  const shotH = Math.round((shotW / CROP.width) * CROP.height)
  const headH = Math.round(h * 0.27)
  const top = Math.min(headH, h - shotH - Math.round(h * 0.03))

  const titleSize = Math.round(w * 0.082)
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#101010"/>
        <stop offset="60%" stop-color="#080808"/>
        <stop offset="100%" stop-color="#050505"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#bg)"/>
    <text x="${padX}" y="${Math.round(headH * 0.42)}" font-family="Segoe UI, Arial, Helvetica, sans-serif"
          font-size="${titleSize}" font-weight="800" fill="#ffffff" letter-spacing="-1">${esc(shot.line1)}</text>
    <text x="${padX}" y="${Math.round(headH * 0.42 + titleSize * 1.18)}" font-family="Segoe UI, Arial, Helvetica, sans-serif"
          font-size="${titleSize}" font-weight="800" fill="#5CB4FF" letter-spacing="-1">${esc(shot.line2)}</text>
  </svg>`

  // Zaoblené rohy snímku — maskou, ať to nevypadá jako nalepený obdélník.
  const radius = Math.round(shotW * 0.055)
  const mask = Buffer.from(
    `<svg width="${shotW}" height="${shotH}"><rect width="${shotW}" height="${shotH}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`
  )

  const app = await sharp(path.join(SRC, shot.file))
    .extract(CROP)
    .resize(shotW, shotH, { kernel: 'lanczos3' })
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()

  const file = path.join(OUT, `iphone${size.name}-${String(index + 1).padStart(2, '0')}.png`)
  await sharp(Buffer.from(svg))
    .composite([{ input: app, left: padX, top }])
    .png()
    .toFile(file)
  return file
}

for (const size of SIZES) {
  for (const [i, shot] of SHOTS.entries()) {
    const f = await build(shot, size, i)
    const meta = await sharp(f).metadata()
    console.log(path.basename(f), meta.width + 'x' + meta.height)
  }
}

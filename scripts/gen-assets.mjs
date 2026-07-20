// Vygeneruje zdrojové ikony/splash pro @capacitor/assets z favicon.svg.
import sharp from 'sharp'
import { readFileSync } from 'fs'

const BG = { r: 8, g: 8, b: 8, alpha: 1 } // #080808 (tmavé téma appky)
const svg = readFileSync('public/favicon.svg')

// Vyrenderuj logo do dané výšky (poměr 48:46), vrať PNG buffer.
async function logo(height) {
  const width = Math.round(height * 48 / 46)
  return sharp(svg, { density: 400 }).resize(width, height, { fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
}

async function canvas(size, logoHeight, bg) {
  const l = await logo(logoHeight)
  const meta = await sharp(l).metadata()
  return sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: l,
      left: Math.round((size - meta.width) / 2),
      top: Math.round((size - meta.height) / 2) }])
    .png()
}

// App ikona (plná, bez průhlednosti) — iOS ji vyžaduje neprůhlednou.
await (await canvas(1024, 620, BG)).toFile('assets/icon-only.png')
// Adaptivní ikona (Android): foreground = logo v safe zóně, background = plná barva.
await (await canvas(1024, 560, { r: 0, g: 0, b: 0, alpha: 0 })).toFile('assets/icon-foreground.png')
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } }).png().toFile('assets/icon-background.png')
// Splash (světlý i tmavý stejný — appka je tmavá).
await (await canvas(2732, 520, BG)).toFile('assets/splash.png')
await (await canvas(2732, 520, BG)).toFile('assets/splash-dark.png')
console.log('Assets generated in assets/')

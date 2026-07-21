// Vyrenderuje PWA ikony ze zdrojových SVG do public/.
import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const pub = join(here, '..', 'public')
const anySvg = readFileSync(join(here, 'icon-any.svg'))
const maskSvg = readFileSync(join(here, 'icon-maskable.svg'))

const jobs = [
  [anySvg, 192, 'pwa-192.png'],
  [anySvg, 512, 'pwa-512.png'],
  [anySvg, 180, 'apple-touch-icon.png'],
  [maskSvg, 512, 'pwa-maskable-512.png'],
  [maskSvg, 192, 'pwa-maskable-192.png'],
]

for (const [svg, size, name] of jobs) {
  await sharp(svg, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(join(pub, name))
  console.log('✓', name, `${size}x${size}`)
}

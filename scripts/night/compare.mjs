// Složí design/compare.html: dvojice „do / после" ze složek design/before
// a design/after (stejné názvy souborů). Bez závislostí, obrázky odkazem.
//   node scripts/night/compare.mjs
import { readdirSync, writeFileSync, existsSync } from 'node:fs'

const TITLES = {
  '01-home': 'Главный экран',
  '02-dashboard': 'Планы',
  '03-active-workout': 'Активная тренировка',
  '03b-active-workout-fold': 'Активная тренировка, первый экран',
  '04-build-workout': 'Сборка тренировки',
  '05-history': 'История',
  '06-workout-detail': 'Тренировка из истории',
  '07-stats': 'Прогресс',
  '08-exercise-detail': 'Упражнение',
  '09-ranks': 'Ранги',
  '10-profile': 'Профиль',
  '11-settings': 'Настройки',
  '12-nutrition': 'Питание',
  '13-weight': 'Трекер веса',
  '14-split-editor': 'Редактор сплита',
  '15-first-launch': 'Первый запуск',
  '16-home-empty': 'Главный, новый аккаунт',
  '17-history-empty': 'История, пусто',
  '18-home-small': 'Главный, 375×667',
  '19-active-small': 'Тренировка, 375×667',
}

const before = readdirSync('design/before').filter((f) => f.endsWith('.png')).sort()
const rows = before
  .map((f) => {
    const key = f.replace('.png', '')
    const after = existsSync(`design/after/${f}`)
    const light = existsSync(`design/after/${key}-light.png`)
    return `<section><h2>${TITLES[key] || key}</h2><div class="pair">
<figure><img loading="lazy" src="before/${f}" alt="до"><figcaption>До</figcaption></figure>
${after ? `<figure><img loading="lazy" src="after/${f}" alt="после"><figcaption>После, тёмная</figcaption></figure>` : '<p>нет снимка «после»</p>'}
${light ? `<figure><img loading="lazy" src="after/${key}-light.png" alt="после, светлая"><figcaption>После, светлая</figcaption></figure>` : ''}
</div></section>`
  })
  .join('\n')

writeFileSync(
  'design/compare.html',
  `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Grind Fit: до и после</title>
<style>
body{margin:0;padding:24px;background:#121315;color:#f3f1ec;font:17px/1.5 system-ui,sans-serif}
h1{font-size:34px;margin:0 0 8px}p{color:#a8a8a2;margin:0 0 24px}
section{margin:0 0 48px}h2{font-size:20px;margin:0 0 12px}
.pair{display:flex;gap:16px;overflow-x:auto;align-items:flex-start}
figure{margin:0;flex:0 0 auto}img{display:block;width:300px;border-radius:18px;border:1px solid #34373c}
figcaption{margin-top:8px;font-size:15px;color:#a8a8a2}
</style>
<h1>Grind Fit: до и после</h1>
<p>Снимки сделаны в Chrome в размере iPhone (390×844) на одних и тех же тестовых данных.</p>
${rows}
</html>`
)
console.log('design/compare.html:', before.length, 'пар')

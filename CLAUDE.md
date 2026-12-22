# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Komentáře v kódu i tenhle soubor jsou česky — drž se toho.

## Příkazy

```bash
npm run dev            # vývoj, http://localhost:5173
npm run build          # web/PWA build
npm run build:mobile   # build pro Capacitor (relativní cesty, bez service workeru)
npm run lint           # eslint
npm test               # testy trackeru váhy (vestavěný node --test, bez závislostí)

cd server && npm run dev      # backend s --watch
cd server && npm run schema   # ručně aplikuje server/schema.sql
```

**Testy má jen tracker váhy** (`tests/*.test.js`, spouští je `npm test`): výpočet,
texty, graf a to, že zápis váhy nesáhne na tréninky ani jiná data. Matematiku
trackeru určuje skill `.claude/skills/weight-trend` — čísla se mění tam i
v `src/lib/weightTrend.js` zároveň, test hlídá, že se nerozešly. Zbytek appky
testy nemá. Změna je ověřená, až když projde `npm run lint`,
`npm run build:mobile` (u trackeru váhy i `npm test`) **a uvidíš ji
běžet v appce**. Vizuální věci (animace, ikony, barvy) se nedají posoudit z
kódu; spusť appku a podívej se, než na tom postavíš další krok.

`npm run lint` hlásí ~9 chyb, které tam byly dřív (`react-hooks/purity`,
`react-refresh/only-export-components`). Neodstraňuj je mimochodem — jen hlídej,
aby jich tvojí prací nepřibylo.

## Architektura

### Dva režimy, jeden seam

Nejdůležitější věc v celém projektu. Appka běží buď proti **vlastnímu API**,
nebo **čistě v localStorage** — a rozhoduje se to v `src/lib/api.js`:

```js
export const API_MODE = !!API_URL || import.meta.env.VITE_API_MODE === '1'
```

`src/lib/backend.js` je **jediné místo**, kde se ta větev řeší. Každá funkce
(`saveWorkout`, `listWorkouts`, `deleteAccount`, …) má uvnitř `if (LOCAL_MODE)`
s implementací nad localStorage a pod ním volání `api(...)`. Obrazovky o
režimu nevědí a nesmí vědět.

**Když přidáváš cokoli, co sahá na data:** implementuj obě větve. Zapomenutá
lokální větev se neprojeví na tvém stroji (ty jedeš v API režimu), ale rozbije
appku každému, kdo běží bez serveru.

Užitečný trik na testování: `VITE_API_URL= VITE_API_MODE= npm run dev -- --port 5174`
nastartuje druhou instanci v lokálním režimu. Jiný port = jiný origin = jiné
localStorage, takže si testovacími daty nerozbiješ ostrý účet.

### Backend

`server/index.js` je jeden Express soubor se všemi routami, `server/db.js` drží
pool a helpery `q` / `one` / `tx`. Autentizace přes JWT v hlavičce, hesla bcrypt.

Schéma (`server/schema.sql`) se **aplikuje samo při startu serveru** a je
idempotentní — žádný ruční migrační krok. Nové sloupce piš tak, aby šly pustit
opakovaně (`create table if not exists`, `alter table … add column if not exists`).
Ve spodní části souboru je blok, který při každém startu doplní chybějící cviky.

Data visí kaskádou na `profiles` → `users`, takže smazání uživatele smaže
všechno jeho. XP je ale na **dvou místech**: v `xp_events` (historie) a jako
průběžný součet v `profiles.total_xp`. Kdo sahá na jedno, musí sáhnout i na
druhé, jinak rank přestane odpovídat historii.

### Rank a XP

Rank se **nikdy neukládá** — počítá se z `total_xp` přes `getRank()` v
`src/lib/ranks.js`. Odznaky kreslí `RankBadge.jsx` jako SVG/CSS (kovový
šestihran, křídla, koruna), takže tiery nemají ikony ani obrázky.

### Čtyři cíle z jednoho kódu

`vite.config.js` přepíná podle režimu a proměnné:

| cíl | jak | rozdíl |
|---|---|---|
| web / PWA | `npm run build` | service worker, `base: '/'` |
| mobil (Capacitor) | `npm run build:mobile` | `base: './'`, bez SW, API URL z `.env.mobile` |
| desktop (file://) | `SINGLE_FILE=1 npm run build` | všechno inline v jednom HTML |

Proto je router **HashRouter** — jiný by z `file://` ani z Capacitor webview
nefungoval. Nepřepisuj ho na BrowserRouter.

`src/lib/native.js` drží všechno, co běží jen na mobilu (status bar, splash,
hardwarové zpět). Na webu se tiše přeskočí.

### Vzhled

Barvy jdou přes CSS proměnné v `src/index.css` a Tailwind tokeny
(`bg-card`, `text-accent`, `border-line`, `text-gold`, `text-danger`).
**Nepiš hexy do komponent** — rozbiješ tím přepínání témat, kterých je osm.

Dvě sady ikon: `components/icons.jsx` (tenká linka, navigace a ovládání) a
`components/glyphs.jsx` + `foodGlyphs.jsx` (plné barevné glyfy, nahradily emoji).
Emoji v UI nepatří — vykresluje je operační systém, takže vypadají na každém
zařízení jinak a nejdou obarvit.

## Konvence, které kód vynucuje

**Komentáře vysvětlují PROČ, ne CO.** Podívej se na `src/lib/useTapLaunch.js`
nebo na blok `.route-view` v `index.css` — komentář popisuje, jaký problém to
řeší a co se stalo, když to bylo jinak. Komentáře typu „nastaví stav" nepiš.

**Žádné `alert()` ani `confirm()`.** V Capacitoru systémové okno zablokuje celé
webview. Používej `components/ConfirmSheet.jsx` a vlastní hlášky ve stránce.
Potvrzení má pojmenovat, co konkrétně se ztratí (kolik sérií, kolik XP), ne se
ptát obecně.

**Pozor na `transform` u rodičů modálních oken.** Prvek s transformem (i s
`will-change: transform`) se stává containing blockem pro `position: fixed`
potomky. V `index.css` u `.route-view` je popsané, jak kvůli tomu modály
odskakovaly mimo obrazovku. Animace, které nechávají transform viset, dávej
jen tam, kde pod nimi žádné fixed okno není.

**Vlastní cviky a rutiny jsou uživatelská data.** `routine.emoji` může obsahovat
starý emoji znak z dřívějška — `RoutineGlyph` to schválně snese, ať lidem
z uložených rutin nezmizí ikona.

**`src/lib/owner.js`** hlídá funkci, která patří jen majiteli instalace
(import konkrétních vah). Než přidáš něco osobního, zvaž, jestli to nepatří
za stejnou bránu.

## Vydání verze

Řetěz je: push → Render (backend, auto-deploy) a Codemagic (iOS build).

1. Zvedni `MARKETING_VERSION` v `ios/App/App.xcodeproj/project.pbxproj`
   (build number si Codemagic dopočítá podle posledního na TestFlightu).
2. `npm run lint` a `npm run build:mobile`.
3. Commit a push na `main`.
4. Codemagic → Grind → Start new build → workflow **Grind iOS**.

Detaily (účty, podpis, App Store Connect) jsou v `MOBILE_DEPLOY.md` a
`codemagic.yaml`. `codemagic.yaml` má u každého kroku komentář, proč tam je —
projekt je na **Swift Package Manageru**, ne CocoaPods, takže žádný `pod install`.

Backend na Renderu se nasadí sám z pushe. Ověř endpoint, než na něj v appce
spolehneš (`curl -X DELETE https://grind-kene.onrender.com/auth/me` → `401`
znamená, že route žije; `404` že ještě nedojel deploy).

## Čemu v repu nevěřit

**`README.md` je zastaralý.** Popisuje Supabase jako backend a staré názvy
ranků. Supabase se nepoužívá — `src/lib/supabase.js` je mrtvý soubor, nic ho
neimportuje, a balíček `@supabase/supabase-js` zůstal v `package.json`
jen historicky. Pravda je v `MOBILE_DEPLOY.md` a v `server/`.

`PLAN.md` a `NIGHT-QUEUE.md` jsou pracovní poznámky, ne specifikace.

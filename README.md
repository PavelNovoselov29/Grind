# Grind Fit 💪

Mobilní aplikace na zapisování tréninků v posilovně. Za každý trénink dostaneš XP a postupuješ po rancích od Bronze až po Mr. Olympia.

**App Store:** https://apps.apple.com/cz/app/grindfit/id6809174242

Aplikaci jsem vymyslel a postavil sám s pomocí AI (Claude Code). Je vydaná v App Storu pod názvem GrindFit. Nejnovější verzi **1.0.22** testuji přes **TestFlight** s dalšími lidmi a podle jejich připomínek ji upravuji.

> Screenshoty: sem vlož 3–4 obrázky z aplikace (domovská obrazovka, trénink, ranky, statistiky).

## Co umí

**Trénink**
- vlastní tréninkový split ze šablony (Push / Pull / Legs, Full Body, Bro Split) nebo od nuly
- rychlé zapisování sérií: váha, opakování, RIR
- jednostranné cviky se zapisují zvlášť pro levou a pravou stranu
- u každé série vidíš čísla z minula a cíl pro progresivní přetížení
- odpočinkový časovač se spustí sám po odškrtnutí série
- 140 cviků (hlavně stroje a kladky) a možnost přidat vlastní

**Ranky a motivace**
- XP za docházku, objem, série tréninků a osobní rekordy
- ranky pro celý profil i pro jednotlivé cviky, animace RANK UP! přímo v tréninku

**Přehledy**
- kalendář tréninků, grafy objemu a síly, váha a tělesné míry
- shrnutí po každém tréninku: co šlo nahoru a co dolů

**Výživa**
- denní cíl kalorií a makroživin podle váhy a cíle
- deník jídla s databází Open Food Facts a skenováním čárových kódů

**Data**
- funguje i bez připojení, data se nahrají po obnovení spojení
- export do JSON a CSV, smazání účtu přímo v aplikaci
- angličtina, čeština a ruština

## Technologie

| Část | Použito |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, Recharts |
| Mobilní obal | Capacitor (iOS a Android z jednoho kódu) |
| Backend | Node.js, Express, PostgreSQL, přihlášení přes JWT |
| Hosting | Render (API), Neon (databáze) |
| Build a distribuce | Codemagic (iOS build v cloudu, bez Macu), TestFlight |

## Jak jsem na tom pracoval

Kód jsem psal s pomocí AI (Claude Code). Moje práce byla hlavně rozhodovat, co má aplikace dělat, zadávat úkoly, testovat na telefonu, hledat chyby a rozhodovat, co se opraví a jak. V repozitáři je vidět historie: přes 70 commitů od července 2026.

Co jsem se na projektu naučil:
- jak se webová aplikace dostane do iPhonu (Capacitor, podepisování, TestFlight)
- jak spolu mluví frontend, API a databáze
- jak sbírat zpětnou vazbu od testerů a vydávat nové verze

## Spuštění

```bash
npm install
npm run dev
```

Aplikace poběží na http://localhost:5173. Bez nastaveného serveru ukládá data jen v prohlížeči, takže si ji lze vyzkoušet hned.

Backend (volitelně):

```bash
cd server
npm install
npm run dev
```

Potřebuje PostgreSQL a proměnné podle `.env.example`. Mobilní build: `npm run mobile:ios` nebo `npm run mobile:android`.

## Struktura

- `src/pages/` – obrazovky aplikace
- `src/components/` – sdílené komponenty (časovač, grafy, odznaky ranků)
- `src/lib/` – logika: XP, ranky, cviky, práce s daty
- `server/` – API server a databázové schéma
- `ios/`, `android/` – nativní projekty Capacitoru

## Autor

Pavel Novoselov · [LinkedIn](https://www.linkedin.com/in/pavel-novoselov-250b95420/) · pnovos690@gmail.com

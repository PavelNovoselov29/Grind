# Noční fronta — Grind

Pracovní seznam pro noční běh. Jeden běh = jedna položka, po ní commit
(lokálně, BEZ push) a odškrtnutí tady. Nahoře to, co je nejvíc vidět.

## Pravidla běhu

- Po každé změně: `npx eslint <změněné soubory>` bez chyb **a** `npm run build`.
- Commit lokálně, **žádný `git push`**, žádný deploy na Render.
- **Nesahat** na App Store Connect, TestFlight, Codemagic, `.env*`.
- Když položka vyjde na něco nejasného nebo riskantního — přeskočit
  a napsat sem proč. Radši méně, ale ověřeně.

## Fronta

### 1. Systémové dialogy pryč (nejvíc vidět na telefonu)
`confirm()` a `alert()` v appce otevřou systémové okno iOS; v Capacitoru
navíc blokují celé webview. Nahradit vlastním potvrzením v UI.
- [x] `ActiveWorkout.jsx:309` alert „Add at least one set"
- [x] `ActiveWorkout.jsx:321` alert „Saving failed"
- [x] `ActiveWorkout.jsx:341` confirm „Discard this unsaved workout?"
- [x] `Nutrition.jsx:317` alert „Product not found for this barcode"
- [x] `BodyweightTracker.jsx:73` confirm „Delete this entry?"
- [x] `MeasurementsTracker.jsx:75` confirm „Delete these measurements?"
- [x] `ExercisePicker.jsx:71` confirm „Delete custom exercise"
- [x] `RankUpOverlay.jsx:22` alert s textem do schránky

### 2. Chyby, které hlásí lint
- [x] `process is not defined` — eslint nemá Node prostředí pro
      `server/**` a `vite.config.js`; doplnit do `eslint.config.js`.
- [x] `server/index.js:825` nepoužitý `_next` v error middleware.
- [x] `setState` synchronně v efektu (ActiveWorkout) — přepsáno.
      V AuthContextu už chyba není (setState je tam v `.then()`, tedy
      asynchronně) — lint tam hlásí jinou věc, viz bod o Fast Refresh.
- [x] `useEffect` bez závislosti `user` na 4 místech — ověřit a opravit
      tak, aby se data znovu nenačítala pořád dokola.

### 3. Osobní data v balíčku appky
`src/lib/starterGoals.js` nese konkrétní váhy jednoho člověka a tlačítko
„Import my 17 lifts" uvidí každý, kdo si appku stáhne.
- [x] Skrýt import za vlastní účet / onboarding, ať cizí uživatel vidí
      prázdný stav a vlastní zadání cíle.
      Pozn.: majitel se pozná podle e-mailu účtu. Fallback je
      pnovos690@gmail.com; kdyby byl účet v appce na jiném e-mailu,
      stačí do .env doplnit VITE_OWNER_EMAILS=<ten e-mail> (soubory
      .env jsem podle zadání nesahal).

### 4. Drobná poctivost UI
- [x] Onboarding pořád slibuje „Bronze to Mr. Olympia" — ranky cviků
      se mezitím změnily na osobní milníky, text opravit.
      (XP ranky účtu zůstávají, jen už nejsou hlavní slib; navíc
      opravena věta, že tělesná váha slouží „strength ranks".)
- [x] Prázdné stavy: Nutrition bez jídla a Stats bez tréninků vypadají
      mrtvě — doplnit jednu větu, co s tím udělat.
- [x] Projít obrazovky na šířce telefonu (390 px) a opravit, co se láme.
      Nic nevylézalo z viewportu; ořezával se text — názvy cviků a motto
      na kartě milníku a názvy jídel ve vyhledávání. Opraveno.

## Hotovo

- **NALEZENA OSTRÁ CHYBA: modální okna mimo obrazovku.** `.route-view`
  měla `will-change: transform` a `animation … both`, takže na ní zůstal
  transform — a prvek s transformem se stává „containing blockem" pro
  `position: fixed` potomky. Všech devět oken v appce (výběr cviku, skener
  čárových kódů, kalkulačka kotoučů, rank-up, potvrzení) se pak umisťovalo
  podle CELÉ stránky, ne podle displeje: na tréninku s deseti cviky
  (4042 px) spadla o tisíce pixelů pod viditelnou oblast. Změřeno
  v prohlížeči před opravou (overlay 4042 px, karta na top 3871) i po ní
  (overlay 720 px = výška okna, karta vidět).
- **Trénink se staví rovnou s daty** — obnova rutiny i rozdělaného
  tréninku se počítá při prvním renderu místo v efektu (žádný druhý
  průchod). Ověřeno ostrým testem: start z Upper → vyplněno 46,25 × 6 →
  tvrdý reload → trénink i čas běží dál.
- **Zahození tréninku neříká polopravdu** — dřív hlásilo „nic zatím
  nezalogováno", i když v sériích byla vyplněná čísla (jen neodškrtnutá);
  teď počítá i je.

- **`_next` v obsluze chyb zůstal, opraveno pravidlo** — Express pozná
  obsluhu chyb podle počtu parametrů (musí být čtyři), takže smazat
  `_next` by z ní tiše udělalo obyčejný middleware a server by přestal
  vracet JSON chyby. Lint teď u Node souborů bere podtržítko jako
  „schválně nepoužité".

- **Lint konečně ví, co je server a co prohlížeč** — `eslint.config.js` má
  teď dvě sady: `src/**` jako React v prohlížeči a server, skripty
  a konfigy jako Node. Zmizelo devět hlášek „'process' is not defined",
  což byly chyby hlášené tam, kde žádné nebyly.

- **Konec systémových oken v celé appce** — nový `ConfirmSheet` (jeden
  komponent místo čtyř kopií) se ptá u mazání váhy, měr i vlastního cviku
  a zavírá se klepnutím vedle nebo Escapem; nenalezený čárový kód hlásí
  proužek nad lištou a rank-up jen přepne tlačítko na „Copied". Žádný
  `alert()`/`confirm()` v appce nezůstal.

- **ActiveWorkout bez systémových oken** — hlášky („přidej aspoň jednu sérii",
  „uložení selhalo") se ukazují jako proužek pod hlavičkou a zahození
  rozdělaného tréninku potvrzuje vlastní list, který navíc řekne, kolik sérií
  se ztratí. `alert()`/`confirm()` v Capacitoru blokovaly celé webview.
- `useEffect` deps: 13 obrazovek přepsáno na `userId` (0 varování exhaustive-deps, build OK) — commit 5497733
- Osobní váhy: import 17 cviků vidí jen majitelský účet a data se stahují lazy chunkem, v hlavním bundlu už nejsou
- Onboarding: hlavní slib je milníková žebříčka cviku; tělesná váha už neslibuje strength ranky
- Prázdné stavy: Stats/Progress i Nutrition mají teď vysvětlení a jedno tlačítko dál (workout / add food)
- 390 px: proměřeny všechny routy v opravdovém 390×844 viewportu; opraveno ořezávání názvů cviků, motta a názvů jídel

---
name: weight-trend
description: Jediný zdroj pravdy pro matematiku trackeru váhy (trend, sklon, kcal bilance, status, porovnání s cílem, okrajové případy). Použij, když se mění nebo kontroluje výpočet v src/lib/weightTrend.js, jeho testy nebo texty, které z výpočtu vycházejí.
---

# Tracker váhy — výpočet

Tenhle soubor je **jediný zdroj pravdy** pro matematiku obrazovky Weight.
Kód je v `src/lib/weightTrend.js`, testy v `tests/weightTrend.test.js`.

**Pravidlo změny:** číslo nebo vzorec se mění nejdřív tady, pak v konstantách
na začátku `src/lib/weightTrend.js` a v testech. Test „konstanty sedí se
skillem" čte tabulku níž a shodí se, když se kód a skill rozejdou.

Váha jednoho dne skáče kvůli vodě, soli a jídlu. **Nikdy se nedělá závěr
z rozdílu dvou dnů** — všechno níž pracuje s trendem a se sklonem za týdny.

## Konstanty

Názvy jsou stejné jako v kódu. Sloupec „Hodnota" čte test — neměň formát řádků.

| Konstanta | Hodnota | Jednotka | K čemu |
|---|---|---|---|
| `MIN_WEIGHT_KG` | 30 | kg | nejnižší váha, kterou vstup přijme a výpočet použije |
| `MAX_WEIGHT_KG` | 300 | kg | nejvyšší taková váha |
| `MAX_WEIGHT_DECIMALS` | 2 | míst | desetinná místa na vstupu |
| `TREND_ALPHA` | 0.1 | — | váha nového měření v trendu za jeden den |
| `SLOPE_WINDOW_DAYS` | 21 | dní | okno pro sklon (včetně dne posledního záznamu) |
| `KCAL_PER_KG` | 7700 | kcal/kg | přepočet kg tělesné hmoty na kcal |
| `KCAL_ROUND_STEP` | 50 | kcal | zaokrouhlení rozsahu na obrazovce |
| `MIN_ENTRIES_IN_WINDOW` | 10 | záznamů | minimum záznamů v okně |
| `MIN_SPAN_DAYS` | 14 | dní | minimum mezi prvním a posledním záznamem okna |
| `MAINTENANCE_BAND_KCAL` | 100 | kcal/den | pásmo „kolem udržování" |
| `STATUS_ERROR_MULTIPLIER` | 1 | × chyba | pod tímhle násobkem chyby je status „kolem udržování" |
| `CONFIDENT_ERROR_MULTIPLIER` | 2 | × chyba | od tohohle násobku je status jistý |
| `STALE_AFTER_DAYS` | 7 | dní | po kolika dnech bez záznamu se místo statusu prosí o zvážení |
| `DAYS_PER_WEEK` | 7 | dní | přepočet sklonu na týden |
| `CUT_MIN_PCT_PER_WEEK` | -1.0 | % / týden | spodní hranice normy pro cut |
| `CUT_MAX_PCT_PER_WEEK` | -0.25 | % / týden | horní hranice normy pro cut |
| `MAINTAIN_MIN_PCT_PER_WEEK` | -0.25 | % / týden | spodní hranice normy pro maintain |
| `MAINTAIN_MAX_PCT_PER_WEEK` | 0.25 | % / týden | horní hranice normy pro maintain |
| `BULK_MIN_PCT_PER_WEEK` | 0.1 | % / týden | spodní hranice normy pro bulk |
| `BULK_MAX_PCT_PER_WEEK` | 0.5 | % / týden | horní hranice normy pro bulk |
| `TOO_FAST_LOSS_PCT_PER_WEEK` | -1.0 | % / týden | rychlejší úbytek = klidné varování |
| `FUTURE_TOLERANCE_DAYS` | 1 | den | o kolik smí být záznam „napřed" (změna časového pásma) |
| `BOUNDARY_EPSILON` | 0.000000001 | — | tolerance plovoucí čárky na hranicích |

Konstanty obrazovky — nejsou matematika, ale jsou ve stejném bloku kódu,
aby všechna čísla trackeru byla pohromadě:

| Konstanta | Hodnota | Jednotka | K čemu |
|---|---|---|---|
| `CHART_PERIOD_1M_DAYS` | 30 | dní | období grafu „1M" |
| `CHART_PERIOD_3M_DAYS` | 90 | dní | období grafu „3M" |
| `CHART_PERIOD_1Y_DAYS` | 365 | dní | období grafu „1Y" |
| `HISTORY_PAGE_SIZE` | 14 | záznamů | kolik záznamů historie se ukáže po otevření; „Show older weigh-ins" počet zdvojnásobí |
| `WEIGHT_STEP_KG` | 0.1 | kg | o kolik mění váhu tlačítka − a + u vstupu |

## Pojmy

- **Klíč dne** — text `YYYY-MM-DD` podle **místního** času telefonu
  (`getFullYear/getMonth/getDate`). Nikdy přes `toISOString` (to je UTC).
- **Číslo dne** — `Date.UTC(rok, měsíc − 1, den) / 86400000`. Veškeré počítání
  s daty jde přes čísla dnů, takže letní čas (den o 23 nebo 25 hodinách)
  ani změna pásma nic nerozbije. `new Date('YYYY-MM-DD')` se nepoužívá —
  čte se jako UTC a západně od Greenwiche ukáže předchozí den.
- **Dnešek** — klíč dne v okamžiku akce. Výpočet ho dostává jako parametr
  a sám hodiny nečte (kvůli testům a kvůli appce, která přes noc leží na pozadí).
- **Platný záznam** — klíč je skutečné kalendářní datum (po převodu tam
  a zpět vyjde stejný text), váha je konečné číslo v `MIN_WEIGHT_KG`–`MAX_WEIGHT_KG`
  a den není dál než `dnešek + FUTURE_TOLERANCE_DAYS`. Ostatní záznamy do
  trendu, sklonu, grafu ani předvyplnění nejdou; v historii zůstávají
  s poznámkou a jdou smazat.
- Platné záznamy se seřadí podle čísla dne. Jeden den = jeden záznam; kdyby
  jich přišlo víc, platí poslední.

## Výpočet krok za krokem

### 1. Trend (čára v grafu)

Exponenciální vyhlazení přes **celou** platnou historii:

- první hodnota: `trend = váha`
- další: `trend = minulý trend + alfa × (váha − minulý trend)`
- `alfa = 1 − (1 − TREND_ALPHA)^d`, kde `d` je počet dní od předchozího
  záznamu. Pro `d = 1` je to 0.1; mezera 5 dní dá stejný výsledek jako pět
  denních kroků se stejnou váhou.

### 2. Sklon (rychlost změny)

- **Okno:** platné záznamy s `den posledního záznamu − den ≤ SLOPE_WINDOW_DAYS − 1`.
  Okno je ukotvené na **posledním záznamu**, ne na dnešku.
- Lineární regrese (nejmenší čtverce) přes **původní váhy**, na ose X jsou
  **čísla dnů**, ne pořadí záznamů. Vyhlazený trend se sem nedosazuje — zpožďuje se.
- Počítá se centrovaně: `Sxx = Σ(x − x̄)²`, `Sxy = Σ(x − x̄)(y − ȳ)`,
  `sklon = Sxy / Sxx` (kg/den).
- Směrodatná chyba sklonu: `SSE = Σ(reziduum²)` přímo z reziduí,
  `SE = √(SSE / (n − 2) / Sxx)`. Zkrácený vzorec pro SSE se nepoužívá —
  na ideální přímce dává záporné číslo a z něj `NaN`.
- `n < 3` nebo `Sxx = 0` → sklon není (pojistka; při dostatku dat nenastane).

### 3. Bilance a chyba

- `bilance = sklon × KCAL_PER_KG` (kcal/den). Minus = deficit, plus = surplus.
- `chyba = SE × KCAL_PER_KG`.

### 4. Dost dat?

V okně musí být aspoň `MIN_ENTRIES_IN_WINDOW` záznamů **a** mezi prvním
a posledním záznamem okna aspoň `MIN_SPAN_DAYS` dní. Jinak se bilance,
status ani porovnání s cílem **neukazují**.

### 5. Stav obrazovky (první, který platí)

1. `empty` — není žádný platný záznam.
2. `stale` — `dnešek − den posledního záznamu > STALE_AFTER_DAYS`
   (záporný rozdíl se bere jako 0). Místo statusu prosba o zvážení.
3. `collecting` — není dost dat (bod 4). Ukazuje se postup.
4. `ready` — počítá se status.

### 6. Status a jistota

`a = |bilance|`, `E = chyba`. Porovnává se násobením (E může být 0):

| Podmínka (první, která platí) | Status | Zóna | Jistý |
|---|---|---|---|
| `a ≤ MAINTENANCE_BAND_KCAL` | `maintenance` | `band` | — |
| `a < STATUS_ERROR_MULTIPLIER × E` | `maintenance` | `noise` | — |
| `a < CONFIDENT_ERROR_MULTIPLIER × E` | `deficit` / `surplus` | `leaning` | ne |
| jinak | `deficit` / `surplus` | `clear` | ano |

Status (první tři sloupce) je přesně podle zadání. Navíc je příznak
jistoty: v zóně `leaning` se na obrazovce píše „Probably a deficit/surplus",
bez porovnání s cílem a bez varování. Důvod je v oddílu „Výklady zadání".

Hranice jsou inkluzivní s tolerancí `BOUNDARY_EPSILON` ve prospěch
inkluzivní strany: `a ≤ 100 + ε`, `a + ε ≥ k × E`.

### 7. Rozsah kcal na obrazovce

`round50(v) = Math.round(v / KCAL_ROUND_STEP) × KCAL_ROUND_STEP`, vždy na
nezáporném čísle (zaokrouhlení záporných čísel je v JS nesymetrické).

- **deficit / surplus:** `lo = round50(max(0, a − E))`, `hi = round50(a + E)`.
  `lo = hi` → „about hi"; `lo = 0` → „up to hi"; jinak „about lo–hi".
- **maintenance:** „within ±X", `X = max(KCAL_ROUND_STEP, round50(a + E))`.

### 8. Tempo a porovnání s cílem

- `tempo = sklon × DAYS_PER_WEEK / poslední hodnota trendu × 100` (% / týden).
- Zóna tempa vůči normě cíle (hranice inkluzivní, s tolerancí):
  `below` = pod spodní hranicí, `within` = v normě, `above` = nad horní.
- Normy: cut `CUT_MIN…CUT_MAX`, maintain `MAINTAIN_MIN…MAINTAIN_MAX`,
  bulk `BULK_MIN…BULK_MAX`.
- **Jestli tempo sedí k cíli, určuje zóna tempa. Slova „deficit / surplus /
  drží se" určuje status.** Status je v kcal a normy v % váhy, takže se
  můžou rozejít (100 kcal/den = 9.09 / váha % za týden); proto má tabulka
  níž pro takové případy vlastní neutrální kódy.

### 9. Nápověda u bilance (první řádek, který platí)

1. stav není `ready` → žádný kód (text patří stavu).
2. zóna `noise` → `NOISY`.
3. zóna `leaning` → `LEANING_DEFICIT` / `LEANING_SURPLUS`.
4. jistý deficit a `tempo < TOO_FAST_LOSS_PCT_PER_WEEK` → `TOO_FAST`
   (při jakémkoli cíli i bez cíle; nikdy pochvala).
5. cíl není vybraný → `NO_GOAL`.
6. jinak podle tabulky:

| Cíl | Status | Zóna tempa | Kód |
|---|---|---|---|
| cut | deficit | within | `CUT_ON_TRACK` |
| cut | deficit | above | `CUT_SLOW` |
| cut | maintenance | within | `CUT_ON_TRACK_GENTLE` |
| cut | maintenance | jinak | `CUT_FLAT` |
| cut | surplus | — | `CUT_GAINING` |
| maintain | maintenance | within | `MAINTAIN_ON_TRACK` |
| maintain | deficit | within | `MAINTAIN_SLIGHT_DEFICIT` |
| maintain | surplus | within | `MAINTAIN_SLIGHT_SURPLUS` |
| maintain | deficit / maintenance | below | `MAINTAIN_LOSING` |
| maintain | surplus / maintenance | above | `MAINTAIN_GAINING` |
| bulk | surplus | within | `BULK_ON_TRACK` |
| bulk | surplus | below | `BULK_SLOW` |
| bulk | surplus | above | `BULK_FAST` |
| bulk | maintenance | within | `BULK_ON_TRACK_GENTLE` |
| bulk | maintenance | below | `BULK_FLAT` |
| bulk | deficit | — | `BULK_LOSING` |

Kombinace, které fyzicky nenastanou (např. maintain + deficit + above —
záporná bilance nemůže mít kladné tempo), vlastní řádek nemají; funkce
i pro ně vrátí některý kód stejného cíle, nikdy nic prázdného.

### 10. Postup sběru dat („ještě N vážení")

`k` = nejmenší počet dalších vážení **den po dni**, po kterém bude dat dost.
Přidávají se dny `t0, t0+1, …`, kde `t0 = max(dnešek, poslední záznam + 1)`
(prázdný log: `t0 = dnešek`), a zkouší se stejná podmínka jako v bodě 4.
Nikdy není víc než `MIN_SPAN_DAYS + 1`.

Prosté `10 − počet` nestačí: 14 záznamů za 14 dní po sobě má rozpětí jen 13.

## Okrajové případy

- **Jeden záznam:** trend = váha, stav `collecting` (k = 14), graf jedna tečka.
- **Konstantní váha:** bilance přesně 0, chyba prakticky 0 (řádu 1e-12),
  status `maintenance`, nikde `NaN` ani záporná nula.
- **Ideální přímka:** chyba ≈ 0, status jistý, rozsah „about X".
- **Mezery v datech:** sklon se počítá po dnech, mezera ho nezkreslí; dny bez
  záznamu nejsou nula a nevymýšlejí se pro ně body.
- **Stejný den dvakrát:** druhé zadání přepíše první (drží to už úložiště).
- **9 záznamů nebo rozpětí 13 dní:** `collecting`, žádný závěr.
- **Vážení 3× týdně:** v okně je nejvýš 9 záznamů → status se neobjeví.
  Obrazovka proto vždy ukazuje samotné pravidlo, ne jen „ještě N".
- **Pauza:** po víc než 7 dnech `stale`; po návratu znovu `collecting`.
  Stav se může vrátit z `ready` do `collecting` i po novém záznamu (staré
  záznamy vypadnou z okna) — je to správně, text zůstává klidný.
- **Záznam „ze zítřka"** (let na západ): platný, není `stale`, jde upravit.
  Záznam dál než zítra je neplatný — jinak by okno ukotvené na něm
  zmrazilo obrazovku.
- **Záznam mimo 30–300 kg nebo s nesmyslným datem** (starý formulář přijal
  cokoli): neplatný, viz „Platný záznam".
- **Letní čas a změna pásma:** rozdíl dnů 2027-03-28 → 29 i 2026-10-25 → 26
  je přesně 1; stejné záznamy a stejný „dnešek" dají stejný výsledek
  v jakémkoli časovém pásmu.
- **Překlep uvnitř 30–300** (72 místo 82): výpočet ho neodhalí, uživatel ho
  opraví v historii. Viz „Známá omezení".

## Vzorové příklady

Čísla spočítaná nezávisle na kódu; testy je mají jako literály.

1. **Deficit.** 21 dní po sobě od 2026-12-01, váha `85 − 0.05 × i`:
   sklon −0.05, bilance −385.000, chyba ≈ 0, `deficit` jistý, rozsah
   „about 400", trend 84.3953, tempo −0.4147 %/týden, cíl cut → `CUT_ON_TRACK`.
2. **Surplus.** 21 dní od 2026-12-01, váha `70 + 0.03 × i`: bilance 231.000,
   `surplus` jistý, „about 250", trend 70.3628, tempo 0.2985, cíl bulk →
   `BULK_ON_TRACK`.
3. **Konstantní váha** 80.0 × 21 dní: bilance 0, chyba 0, `maintenance`,
   „within ±50".
4. **Mezery.** Dny 0–9, 19, 20, váha `85 − 0.05 × den`: bilance −385.000.
   (Regrese přes pořadí záznamů by dala −627.3 — proto je to dobrý test.)
5. **Mezery + přechod na letní čas.** Klíče 2027-03-16, 03-17, 03-19, 03-20,
   03-23, 03-24, 03-26, 03-29, 03-30, 04-01, 04-04, 04-05; váhy 84.6, 85.1,
   84.3, 84.9, 84.2, 84.7, 83.9, 84.4, 83.6, 84.1, 83.5, 83.8:
   sklon −0.058599647, bilance −451.217, chyba 109.387, rozsah „about 350–550",
   trend 84.0420, tempo −0.4881 %/týden.
6. **Trend s mezerami.** Dny 2026-12-01, 12-02, 12-04, 12-11, 2027-12-11
   s vahami 80, 81, 79, 80, 75 → trend 80, 80.1, 79.891, 79.947866, 75.0.
7. **Šum ±0.8 kg na stálé váze.** Generátor `mulberry32(seed)`, 21 dní po
   sobě, váha `round((80 + (rnd() × 2 − 1) × 0.8) × 10) / 10`.
   Seed 1: bilance −175.0, chyba 128.8 → `deficit`, ale **nejistý**.
   Seed 4: bilance 272.0, chyba 118.6 → jistý `surplus` (záruka je
   statistická, ne absolutní). Na seedech 1–200 je jistých statusů 7
   (test pouští nejvýš 25); samotné pravidlo ze zadání by jich dalo 62.

## Výklady zadání a odchylky

Každý bod navrhl Claude při zadání trackeru (prosinec 2026); majitel je
dostal v plánu a může je změnit — pak se mění tady jako první.

- **Okno „posledních 21 dní" končí posledním záznamem, ne dneškem.** S kotvou
  na dnešku by týdenní pauza dala rozpětí 13 dní a „málo dat" dřív než
  „zvaž se".
- **Příznak jistoty (varianta C).** Pravidlo statusu ze zadání (práh jedna
  chyba) na stálé váze se šumem ±0.8 kg ukáže deficit nebo surplus asi ve
  třetině dní, takže povinný test „šum → žádný jistý závěr" poctivě
  nesplní. Status proto zůstává podle zadání, ale jistý je až od dvou chyb.
  Varianta B (místo `leaning` psát „zatím nejasné") a varianta A (bez
  příznaku) jsou otázka pro majitele.
- **Rozsah u `maintenance` jako „within ±X".** Zadání popisuje rozsah jen pro
  deficit a surplus; `|bilance| ± chyba` tady ztrácí znaménko.
- **Zóna `noise` má vlastní nápovědu.** Status je podle zadání „kolem
  udržování", ale tvrdit „váha stojí" při odhadu −300 ± 400 kcal by nebyla pravda.
- **Záznam smí být o den napřed** a vstup bere nejvýš 2 desetinná místa.

## Známá omezení metody

- Chyba sklonu předpokládá, že odchylky jednotlivých dní jsou nezávislé.
  Když váha „plave" několik dní po sobě (voda, sůl), je skutečná nejistota
  větší a falešných statusů přibývá při jakémkoli prahu.
- Pomalý cyklus (např. 28denní) v okně 21 dní vypadá jako skutečný sklon.
- Pomalý bulk (kolem +230 kcal) se při šumu ±0.8 kg ukáže jako jistý jen
  zhruba ve 40 % dní; zbytek je `leaning` nebo `maintenance`.
- Překlep uvnitř povoleného rozsahu výpočet nepozná.

## Co sem nepatří

Texty obrazovky (kromě názvů kódů), vzhled, ukládání dat a měřítka os grafu.

---
name: vylepsi-design
description: Projde vzhled konkrétní obrazovky appky a vylepší ho — spustí appku, podívá se na výsledek, porovná s designem zbytku appky i s konkurencí a navrhne či rovnou udělá změny. Použij, když chce Pavel, aby nějaká obrazovka vypadala líp (např. /vylepsi-design Statistiky), nebo když říká, že něco "vypadá špatně".
---

# Designový průchod obrazovkou

Cílem není přemalovat appku, ale **najít konkrétní místa, kde to drhne**, a ta
opravit. Appka už má vlastní vizuální jazyk — tvoje změny do něj musí zapadnout,
ne ho přebít.

## Železné pravidlo

**Nikdy nenavrhuj ani neupravuj vzhled naslepo. Vždycky se nejdřív podívej na
výsledek.** Tohle je nejdůležitější věta v celém skillu. Kód, který vypadá
rozumně, může na obrazovce vypadat jako kaňka — a dokud to neuvidíš, nemáš jak
to poznat. Když v předchozích pokusech tohle někdo přeskočil, třikrát po sobě
dodal ikony, co nešly rozeznat.

## Postup

1. **Zjisti, která obrazovka** (z argumentu, nebo se zeptej). Pokud Pavel jen
   řekl „vypadá to blbě", zeptej se, na kterou obrazovku kouká.

2. **Spusť appku a podívej se na ni.** Použij lokální režim, ať nesaháš na
   ostrá data:

   ```bash
   VITE_API_URL= VITE_API_MODE= npm run dev -- --port 5174
   ```

   Otevři obrazovku v prohlížeči a udělej screenshot. Když je prvek malý
   (ikona, štítek, odznak), udělej si i výřez ve zvětšení — na 24 px se
   nedá posoudit nic.

3. **Porovnej se třemi věcmi:**

   - **Zbytek appky.** Používá obrazovka stejné tokeny jako ostatní? Stejné
     odsazení (`p-5`, `space-y-5`), stejné zaoblení, stejnou hierarchii nadpisů?
     Nesourodost je častější problém než ošklivost.
   - **Vlastní design systém** — `src/index.css` (proměnné, `.card`, `.btn-primary`,
     `.tap`, animace) a `tailwind.config.js` (radius, stíny, `--ease-out`).
   - **Konkurence.** Na tohle máš agenta `design-analytik` — umí prohledat web
     a porovnat s Hevy, Strong, LiftOff. Pusť ho, když si nejsi jistý směrem.

4. **Napiš si seznam konkrétních vad**, ne dojmů. Špatně: „působí to prázdně".
   Dobře: „nadpis a první karta mají mezi sebou 40 px, všude jinde je 20 px",
   „štítek partie má text 11 px na tmavém pozadí, kontrast je pod 4.5:1",
   „ikona zmizí, protože je modrá na modré dlaždici".

5. **Oprav to** — a drž se těchhle mantinelů:

   - Barvy **jen přes tokeny** (`bg-card`, `text-accent`, `border-line`,
     `text-gold`, `text-danger`). Hex do komponenty nepatří, appka má osm témat.
   - Pohyb jen tam, kde něco znamená. Appku otevíráš několikrát denně —
     věčně poskakující prvek zestárne během týdne. Odměny (konec tréninku,
     rekord, rank-up) si pohyb zaslouží, seznam jídel ne.
   - Každá animace musí být vypnutá v `@media (prefers-reduced-motion: reduce)`.
   - Pozor na `transform` u prvku, pod kterým jsou `position: fixed` okna —
     stane se pro ně containing blockem a okna odskočí mimo obrazovku
     (vysvětlené u `.route-view` v `index.css`).
   - Žádné emoji v UI. Vykresluje je operační systém, takže vypadají na každém
     zařízení jinak a nejdou obarvit. Používej `components/glyphs.jsx`.

6. **Podívej se znova.** Screenshot po změně, vedle screenshotu před ní.
   Když to není lepší, zahoď to a zkus jinak — neobhajuj první nápad.

7. **Ověř, že to nespadlo:** `npm run lint` a `npm run build:mobile`.
   Lint hlásí ~9 chyb, které tam byly dřív; hlídej jen, aby jich nepřibylo.

8. **Ukaž Pavlovi, co se změnilo a proč**, česky a konkrétně. Když jsi něco
   zvažoval a zahodil, řekni to — je to užitečnější než seznam hotových věcí.

## Na co si dát pozor

- **Nedělej velký zásah, o který nikdo nežádal.** Když Pavel řekne „oprav ty
  ikony", neměň při tom rozložení obrazovky.
- **Když něco vypadá špatně i po druhé opravě, přehodnoť zadání, ne detaily.**
  Možná je špatně motiv, ne provedení. Zeptej se.
- **Malá velikost je pravda.** Prvek musí fungovat v té velikosti, ve které ho
  člověk uvidí v telefonu — ne ve zvětšení, kde ho kreslíš.

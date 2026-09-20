---
name: ikona
description: Navrhne novou ikonu nebo glyf do appky správným postupem — nejdřív náhled ve velkém vedle zmenšeniny, teprve pak zapojení do kódu. Použij, když chce Pavel novou ikonu, nebo když nějaká stávající "vypadá blbě" (např. /ikona pro obrazovku statistik).
---

# Kreslení ikony do appky

Appka má dvě sady: `src/components/icons.jsx` (tenká linka, navigace a ovládání)
a `src/components/glyphs.jsx` + `foodGlyphs.jsx` (plné barevné glyfy, které
nahradily emoji). Nová ikona patří do jedné z nich — novou sadu nezakládej.

## Proč tenhle skill existuje

Kreslit SVG cestu podle představy a doufat, že to dopadne, **nefunguje**.
Při zavedení glyfů to takhle selhalo třikrát po sobě: paže vypadala jako
šmouha, noha jako bota, další pokus jako žárovka. Pomohlo až postavit si
náhledovou stránku, kde je ikona vidět **velká vedle zmenšeniny**, a iterovat
na tom. Tenhle postup to zapisuje, ať se to neopakuje.

## Postup

1. **Ujasni si motiv.** Co má ikona ukazovat a proč zrovna to? Když jde o něco
   abstraktního, nabídni Pavlovi 2–3 motivy k výběru **dřív**, než začneš
   kreslit — přepsat motiv po hodině kreslení je drahé.

2. **Postav si náhled.** Vytvoř `public/__icons.html` s kandidáty vedle sebe.
   Každý kandidát ukaž **třikrát**: velký (~130 px) na barevné dlaždici jako
   v appce, a pak 32 px a 24 px vedle sebe. Malá velikost rozhoduje.

   Soubor dej do `public/`, ne do scratchpadu — `file://` prohlížeč
   v téhle session neotevře, ale vite ho obslouží na
   `http://localhost:5174/__icons.html`.

   Server spusť v lokálním režimu:
   ```bash
   VITE_API_URL= VITE_API_MODE= npm run dev -- --port 5174
   ```

3. **Koukni se a iteruj.** Screenshot, posuď, přepiš, znova. Typicky dvě až tři
   kola. Co se opakovaně ukázalo:

   - **Silueta rozhoduje, detail ne.** V 30 px se vnitřní kresba slije.
   - **Detail maluj TMAVOU do tvaru, ne světlou navrch.** Světlá skvrna
     uprostřed přebije obrys a z ikony je kaňka s puntíkem.
   - **Skládej z jednoduchých objemů** (obdélníky, kruhy, kapsle), ne z jedné
     vlnovky — geometrie se dá opravit, vlnovka ne.
   - **Ikona na barevné dlaždici musí být tmavá nebo výrazně světlá.** Modrý
     glyf na modré dlaždici zmizí, i když ve zvětšení vypadá skvěle.

4. **Teprve když to sedí, zapoj to do kódu.**
   - Plný barevný glyf → nový záznam do `SHAPES` v `glyphs.jsx` a barva
     do `GLYPH_TONE`. Gradient musí mít unikátní `useId()` — se stejným `id`
     se gradienty mezi ikonami navzájem přepíšou.
   - Tenká linka → nová komponenta v `icons.jsx` přes obal `<Svg>`.
   - Ikona jídla → `foodGlyphs.jsx` plus klíč do `FOOD_GLYPH` v `src/lib/foods.js`.

5. **Smaž náhled:** `rm public/__icons.html`. Nesmí zůstat v repu.

6. **Ověř v appce**, ne jen v náhledu — na skutečné obrazovce, ve skutečné
   velikosti, na dlaždici, kde bude sedět.

7. **`npm run lint` a `npm run build:mobile`.**

## Mantinely

- Emoji do UI nepatří — vykresluje je operační systém, takže vypadají na každém
  zařízení jinak a nejdou obarvit. Výjimka je text, který appka posílá ven
  (třeba sdílecí zpráva u rank-upu), tam je emoji na místě.
- `RoutineGlyph` schválně snese i starý emoji znak — uživatelé ho mají uložený
  ve vlastních rutinách a nesmí jim zmizet ikona.
- Když ikona po dvou kolech pořád nefunguje, **problém je v motivu, ne v
  provedení**. Vrať se ke kroku 1 a zeptej se.

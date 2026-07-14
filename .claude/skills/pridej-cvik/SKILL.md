---
name: pridej-cvik
description: Přidá nový cvik do knihovny cviků fitness appky. Použij, když chce Pavel rozšířit seznam cviků (např. /pridej-cvik Bulharské dřepy nohy). Cvik se přidá do seed sekce v supabase/schema.sql.
---

# Přidání cviku do knihovny

Tvým úkolem je přidat nový předdefinovaný cvik do appky.

## Postup

1. **Zjisti, co Pavel chce přidat.** Z argumentu nebo se zeptej na:
   - název cviku (anglicky, jako ostatní — např. "Bulgarian Split Squat"),
   - svalovou partii (`muscle_group`): jedna z `chest`, `back`, `legs`,
     `shoulders`, `arms`, `core`,
   - vybavení (`equipment`): např. `barbell`, `dumbbell`, `bodyweight`,
     `cable`, `machine`.
   Pokud Pavel zadá český název, navrhni anglický překlad a nech ho potvrdit.

2. **Přečti `supabase/schema.sql`** a najdi seed sekci
   (`insert into public.exercises ...`).

3. **Přidej nový řádek** do správné partie, ve stejném formátu a zarovnání
   jako okolní řádky. Pozor na čárky (poslední řádek před `on conflict`
   nesmí mít čárku navíc / chybějící).

4. **Vysvětli Pavlovi** (česky, krátce), co jsi přidal a — důležité —
   připomeň mu, že aby se cvik objevil v appce, musí ten řádek (nebo celý
   `schema.sql`) znovu spustit v Supabase SQL Editoru, protože databáze
   běží v cloudu, ne v kódu.

## Poznámky

- Drž se stylu okolního kódu (zarovnání sloupců, malá písmena u skupin).
- Pokud cvik už v seznamu je, upozorni Pavla a nepřidávej duplikát.

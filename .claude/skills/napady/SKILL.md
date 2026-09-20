---
name: napady
description: Navrhne konkrétní nápady, co v appce udělat dál — vychází z toho, co už je v kódu a v datech, a ze srovnání s konkurencí. Každý nápad má odhad práce a důvod, proč zrovna on. Použij, když se Pavel ptá "co dál", "čím to vylepšit" nebo chce plán na další krok.
---

# Nápady, co s appkou dál

Cílem **není brainstorming**. Cílem je pár nápadů, které dávají smysl zrovna
téhle appce, seřazených tak, aby bylo jasné, do čeho se pustit první.

## Odkud nápady brát (v tomhle pořadí)

1. **Data, která appka už má, ale neukazuje.** Tohle je zdaleka nejlepší zdroj —
   práce málo, užitek hned. Projdi `server/schema.sql` a `src/lib/`:
   ukládají se RIR, poznámky ke cvikům, tělesná váha, míry, `total_volume`,
   `xp_events`, délka tréninku, supersety. Zeptej se u každého: vidí to
   uživatel někde? Když ne, proč ne — a stálo by to za to?

2. **Místa, kde appka nechá uživatele viset.** Projdi obrazovky a hledej, kde
   něco skončí a nenabídne další krok. Prázdné stavy, dokončené akce, chyby.

3. **Co dělá konkurence.** Pusť agenta `design-analytik` — porovná s Hevy,
   Strong, LiftOff. Neber to jako seznam k překopírování; ptej se, **proč**
   tam ta funkce je a jestli ten důvod platí i pro Grind.

4. **Co Pavel opakovaně řeší ručně.** Když si něco dopočítává na papíře nebo
   se na to ptá pokaždé znovu, patří to do appky.

## Co appka záměrně NEDĚLÁ

Než něco navrhneš, ověř si, že to nejde proti povaze projektu:

- **Žádné plány na výběr.** Appka staví na jednom splitu (Upper / Lower).
  „Deset tréninkových plánů" je proti tomu, jak je navržená.
- **Žádné sdílení mezi uživateli.** Není feed, komentáře ani zprávy — a proto
  taky nejsou potřeba nahlašovací mechanismy, což je vůči App Store výhoda.
  Návrh „sociální funkce" tuhle výhodu zahodí; zmiň to, když ho dáváš.
- **Žádné AI.** Rozbor tréninku je čistá aritmetika z vlastních čísel
  uživatele. Applu je to takhle deklarované.
- **Žádné platby, reklamy ani analytika.** Taky deklarované.

## Jak nápad zapsat

Každý nápad dej v tomhle tvaru, ať se dá rozhodnout bez doptávání:

> **Název** — jednou větou co to je.
> **Proč:** jaký problém to řeší, ideálně s odkazem na to, co už v datech je.
> **Práce:** malá (do hodiny) / střední (odpoledne) / velká (víkend), a co
> konkrétně se musí sáhnout — nezapomeň, že cokoli s daty znamená **obě větve**
> v `src/lib/backend.js` (lokální i API) a často i routu na serveru.
> **Háček:** co na tom může být nepříjemné nebo co se rozbije.

## Postup

1. Projdi kód podle zdrojů výš — nefabuluj, opři každý nápad o konkrétní
   soubor nebo sloupec v databázi.
2. Vyber **5 až 7 nápadů**, ne dvacet. Dlouhý seznam se nedá přečíst ani
   podle něj rozhodnout.
3. Seřaď je podle poměru užitek/práce, ne podle toho, co je zajímavější
   na programování.
4. Na konec přidej **jeden nápad, který doporučuješ zahodit** a proč —
   je to stejně cenné jako doporučení.
5. Zeptej se, který chce Pavel rozpracovat. Nezačínej programovat sám od sebe.

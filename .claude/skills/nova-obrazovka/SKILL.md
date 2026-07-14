---
name: nova-obrazovka
description: Vytvoří novou obrazovku (stránku) v appce a správně ji napojí do routování a navigace. Použij, když chce Pavel přidat novou stránku (např. /nova-obrazovka Nastaveni). Zařídí soubor v src/pages i zapojení do App.jsx.
---

# Přidání nové obrazovky

Tvým úkolem je vytvořit novou stránku appky a zapojit ji, aby se na ni
dalo dostat.

## Postup

1. **Zjisti název obrazovky** (z argumentu nebo se zeptej). Odvoď z něj:
   - název komponenty (PascalCase, anglicky — např. `Settings`),
   - cestu/route (malými písmeny — např. `/settings`),
   - český nadpis pro zobrazení (např. "Nastavení").

2. **Vytvoř soubor** `src/pages/<Komponenta>.jsx` ve stejném stylu jako
   ostatní stránky (např. `src/pages/History.jsx` jako vzor). Použij
   třídy Tailwindu z projektu (`max-w-md`, `card`, `p-5`...) a český
   komentář na začátku. Začni jako jednoduchá kostra s nadpisem.

3. **Zapoj do `src/App.jsx`:**
   - přidej `import` nové komponenty,
   - přidej `<Route path="/<cesta>" element={<Komponenta />} />` mezi
     chráněné routy (uvnitř `<Route element={<ProtectedLayout />}>`),
     pokud má být dostupná jen po přihlášení.

4. **Volitelně — navigace.** Zeptej se Pavla, jestli chce na obrazovku
   odkaz ve spodní liště (`src/components/BottomNav.jsx`). Pokud ano,
   přidej položku do pole `tabs` (pozor: lišta je navržená na 4 záložky +
   prostřední tlačítko; při páté záložce ho upozorni, že se to může
   zmáčknout, a navrhni řešení).

5. **Ověř**, že projekt jde sestavit: spusť `npm run build` a zkontroluj,
   že nejsou chyby.

6. **Vysvětli** Pavlovi česky, co jsi vytvořil a kde to v appce najde.

## Poznámky

- Drž styl okolního kódu, komentáře česky, názvy anglicky.
- Nepřidávej zbytečnou logiku — kostra stačí, obsah doplníte spolu.

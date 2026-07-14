# Grind 💪 — tréninkový deník s ranky

Fitness webová appka pro logování tréninků (série, opáčka, váha, historie)
s gamifikací — za tréninky získáváš **XP** a postupuješ po **rancích**
(Gym Novice → … → Titan).

Stack: **Vite + React + Tailwind CSS** (frontend), **Supabase** (databáze
PostgreSQL + přihlašování), **Recharts** (grafy).

## Jak appku spustit (poprvé)

1. **Nainstaluj balíčky** (jen jednou):
   ```bash
   npm install
   ```

2. **Založ Supabase projekt** (zdarma) na https://supabase.com:
   - Vytvoř nový projekt.
   - V **SQL Editoru** spusť obsah souboru `supabase/schema.sql`
     (vytvoří tabulky, zabezpečení a seznam cviků).
   - V **Project Settings → API** najdi *Project URL* a *anon public key*.

3. **Vytvoř soubor `.env`** (zkopíruj `.env.example`) a doplň klíče:
   ```
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   ```

4. **Spusť vývojový server:**
   ```bash
   npm run dev
   ```
   Appka poběží na http://localhost:5173

## Struktura projektu

- `src/lib/` — čistá logika (oddělená od vzhledu → půjde použít i na mobilu)
  - `supabase.js` — připojení k backendu
  - `ranks.js` — definice ranků + `getRank()`
  - `xp.js` — výpočet XP za trénink
- `src/context/AuthContext.jsx` — info o přihlášeném uživateli
- `src/components/` — sdílené komponenty (navigace, rank, XP pruh)
- `src/pages/` — jednotlivé obrazovky
- `supabase/schema.sql` — databázové schéma (spustit v Supabase)

## Roadmapa

- ✅ **Fáze 1** — základ: projekt, databáze, přihlášení, navigace
- ⬜ **Fáze 2** — logování tréninků + rest timer + historie
- ⬜ **Fáze 3** — statistiky a grafy progresu
- ⬜ **Fáze 4** — gamifikace: XP, ranky, streaky, animace

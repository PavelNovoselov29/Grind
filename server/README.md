# Grind API server (PostgreSQL)

Vlastní backend nad **čistým PostgreSQL** — náhrada za Supabase.
Frontend appky (`../src`) na něj mluví přes `fetch`, když je v kořenovém
`.env` nastavené `VITE_API_URL`.

## Architektura

```
prohlížeč (React)  →  Express API (:4000)  →  PostgreSQL (:5432, db "grind")
   src/lib/api.js      server/index.js          C:\Users\novos\pg\data
```

- **Auth:** vlastní `users` tabulka (email + bcrypt hash), přihlášení vrací **JWT**
  (30 dní), frontend ho drží v `localStorage` (`gymrat_token`).
- **Vlastnictví dat:** hlídá API přes `WHERE user_id = <z tokenu>` (žádné RLS).
- **XP/objem/série/PR:** počítá server v jedné transakci (`server/xp.js`,
  přeneseno 1:1 z `src/lib/xp.js`), aby to sedělo s lokálním režimem.

## Databáze (portable PostgreSQL 17)

Postgres je nainstalovaný **bez admin práv** jako portable binárky:

- binárky: `C:\Users\novos\pg\pgsql\bin`
- data:    `C:\Users\novos\pg\data`
- účet:    uživatel `postgres`, heslo `grind`, databáze `grind`, port `5432`

### Start / stop databáze

```powershell
$BIN = "C:\Users\novos\pg\pgsql\bin"; $DATA = "C:\Users\novos\pg\data"
& "$BIN\pg_ctl.exe" -D $DATA -l "C:\Users\novos\pg\server.log" -o "-p 5432" start
& "$BIN\pg_ctl.exe" -D $DATA status
& "$BIN\pg_ctl.exe" -D $DATA stop      # zastavení
```

### (Re)aplikace schématu

```powershell
$env:PGPASSWORD='grind'
& "C:\Users\novos\pg\pgsql\bin\psql.exe" -U postgres -h 127.0.0.1 -p 5432 -d grind -f schema.sql
```

Schéma je idempotentní (`create table if not exists`, seed jen když je knihovna
cviků prázdná), takže se dá pustit opakovaně.

## Spuštění serveru

```bash
cd server
npm install      # jen poprvé
npm start        # → http://localhost:4000  (npm run dev = auto-restart)
```

Konfigurace v `server/.env` (port, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`).

## Spuštění celé appky (3 procesy)

1. **DB:** `pg_ctl ... start` (viz výše)
2. **API:** `cd server && npm start`
3. **Frontend:** v kořeni `npm run dev` → http://localhost:5173

Kořenový `.env` má `VITE_API_URL=http://localhost:4000` → appka jede v API režimu
(přihlášení/registrace proti serveru). Když `.env` smažeš, appka spadne zpět do
**lokálního režimu** (localStorage, host bez přihlášení).

## Endpointy (přehled)

| Metoda | Cesta | Co dělá |
|-------|-------|---------|
| POST | `/auth/register` `/auth/login` | registrace / přihlášení → `{token, user}` |
| GET | `/auth/me` | ověření tokenu (obnova session) |
| GET/PATCH | `/profile` | profil (XP, série, váha) |
| GET/POST/DELETE | `/exercises` | knihovna cviků + vlastní |
| GET/POST | `/workouts` | historie / uložení tréninku (počítá XP+PR+sérii) |
| GET | `/workouts/:id` | detail tréninku |
| GET | `/performance/last` | minulý výkon u cviku (progresivní přetížení) |
| GET/POST/DELETE | `/routines` | vlastní rutiny |
| GET/POST/DELETE | `/bodyweight` | tělesná váha v čase |
| GET/POST/DELETE | `/measurements` | obvody těla |
| GET/PUT | `/nutrition/goal` | denní cíl kalorií + maker |
| GET/POST/DELETE | `/nutrition/food` | log jídel |

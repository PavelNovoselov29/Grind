# Grind — plán dalšího vývoje

Stav appky: Vite + React + Tailwind + Supabase, běží v LOCAL_MODE (bez .env, data v localStorage).
Funguje: logování tréninku, rest timer, historie, statistiky/grafy, XP + ranky cviků, profil, nastavení, vlastní rutiny.

---

## 1. Přidat všechny cviky

Teď je v appce jen 26 cviků. Cílem je plnohodnotná knihovna (~100+).
Důležité: cviky se musí přidat na **dvě místa zároveň**, aby seděly:
- `src/lib/exercises.js` (lokální režim)
- `supabase/schema.sql` (online režim)

Co doplnit po partiích (návrh):
- **Hrudník:** Decline Bench, Machine Chest Press, Pec Deck, Dumbbell Fly, Dips
- **Záda:** T-Bar Row, Dumbbell Row, Chin-up, Straight-arm Pulldown, Shrugs, Rack Pull
- **Nohy:** Front Squat, Hack Squat, Bulgarian Split Squat, Lunge, Hip Thrust, Leg Press Calf, Goblet Squat
- **Ramena:** Arnold Press, DB Shoulder Press, Rear Delt Fly, Upright Row, Cable Lateral Raise
- **Ruce:** Hammer Curl, Preacher Curl, Cable Curl, Overhead Triceps Ext., Dips (triceps), Close-grip Bench
- **Břicho:** Crunch, Russian Twist, Ab Wheel, Sit-up, Leg Raise

Při přidání cviku doplnit i **obtížnostní násobič** do `src/lib/exerciseRanks.js`
(`EXERCISE_FACTOR`), jinak nový cvik dostane výchozí factor 1.0 a ranky budou nepřesné.

## 2. Normální tréninkové plány

Teď jsou 4 šablony s prázdnými sériemi. Udělat skutečné programy s předvyplněnými
sériemi/opakováními (počet sérií × cílová opakování):
- **Push / Pull / Legs (6 dní)** — klasika pro pokročilé
- **Upper / Lower (4 dny)** — dobrý poměr objem/regenerace
- **Full Body 3× týdně** — pro začátečníky
- **Beginner 5×5** (StrongLifts styl) — dřep/bench/row/OHP/deadlift
- **Bro split (5 dní)** — partie po dnech

Vylepšit i datový model rutiny: u každého cviku ukládat doporučené série + opakování
(teď `routines.js` ukládá jen seznam cviků bez prescripce).

## 3. Co bych ještě dodělal / přidal

**Knihovna cviků**
- České názvy cviků (teď jen anglicky) — dvojjazyčně.
- ~~Vyhledávání a filtr v `ExercisePicker` (podle partie / náčiní / textu).~~ ✅ hotovo (filtrovací chips partie + náčiní vedle textového hledání).
- Návod / popis cviku + zapojené svaly (případně obrázek/animace).

**Logování tréninku**
- Rozcvičovací série (warmup), RPE, supersety.
- ~~Osobní rekordy (PR) — detekce + oslava při překonání.~~ ✅ hotovo (v `ActiveWorkout` — PR efekt při odškrtnutí série + souhrn).
- ~~Kalkulačka kotoučů (plate calculator) a 1RM kalkulačka.~~ ✅ hotovo (`LiftCalculator.jsx`, tlačítko 🧮 v tréninku — nakládání kotoučů dle IPF barev + Epley 1RM).
- Návrh progresivního přetížení (příště přidej X kg / opakování).
- ~~Poznámky u cviku.~~ ✅ hotovo (pole u cviku v tréninku → uloží se a ukáže v detailu tréninku).

**Sledování pokroku**
- ~~Tracking tělesné váhy + míry (obvody)~~ ✅ hotovo (záložka „Tělo" ve Statistikách: `BodyweightTracker.jsx` + `MeasurementsTracker.jsx`, backend `addBodyweight`/`addMeasurement`/…).
- ~~Kalendář tréninků + streaky.~~ ✅ hotovo (`TrainingCalendar.jsx` nahoře na Historii — měsíční mřížka s vyznačenými dny + aktuální/nejdelší série).
- ~~Export dat (CSV / JSON).~~ ✅ hotovo (Nastavení → Export dat: JSON záloha + CSV tréninků, `src/lib/exportData.js`).

**Výživa — trackování maker a kalorií** ✅ MVP hotovo (stránka `/nutrition` + karta na Dashboardu)
- ~~Denní cíl: kalorie + makra, spočítané z váhy a cíle (nabírání / rýsování / udržení).~~ ✅ (`calcGoal` ve `foods.js`, editor cíle)
- ~~Log jídel po dnech — potravina, množství (g), součet kalorií a maker za den.~~ ✅
- ~~Databáze potravin (vestavěný seznam + vlastní jídlo).~~ ✅ (`src/lib/foods.js`, ~95 potravin v kategoriích: maso/ryby, mléčné, pečivo, luštěniny, zelenina, ovoce, ořechy, sladké). Napojení na Open Food Facts API zatím ne.
- ~~Progress bary „snědeno vs. cíl".~~ ✅
- ~~Graf příjmu kalorií v čase.~~ ✅ hotovo (`NutritionTrend.jsx` — sloupcový graf posledních 7 dní vs. cíl, barvy dle plnění, průměr + „dní v cíli"). Propojení s tréninkovými dny zatím ne.
- ~~Datový model do localStorage (`backend.js`).~~ ✅ (`gymrat_nutrition_goal_*`, `gymrat_foodlog_*`). Do `supabase/schema.sql` zatím ne (běží v LOCAL_MODE).

**Produkční nasazení**
- Reálné Supabase (vytvořit .env, nasadit schema.sql) — teď jen lokálně.
- Nasazení na web (Vercel/Netlify) + PWA, aby šlo na mobil „nainstalovat".

**Drobnosti**
- Onboarding pro nového uživatele.
- Light/dark téma (`theme.js` už existuje — dotáhnout).

---

## Doporučené pořadí

1. Rozšířit knihovnu cviků (+ factory do exerciseRanks).
2. Skutečné tréninkové plány se sériemi/opakováními.
3. **Perfektní logování tréninku** — vyhledávání/filtr v pickeru + české názvy, warmup/RPE/supersety, PR detekce + progresivní přetížení, plate/1RM kalkulačka, poznámky.
4. Tracking váhy/měr + kalendář.
5. Trackování maker a kalorií (cíle + log jídel + databáze potravin) — **až po hotovém logování (bod 3)**.
6. Nasazení na Supabase + web (PWA).

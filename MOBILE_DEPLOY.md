# Grind — nasazení do App Store & Google Play

Kompletní postup od hostované databáze až po appku v obchodech.
Appka je **React + Node/Express + PostgreSQL**, zabalená přes **Capacitor**.

Pořadí je důležité: nejdřív musí běžet **backend v cloudu** (appka v mobilu
se na něj připojuje přes napevno zapečenou URL), teprve pak se staví mobilní balíčky.

---

## FÁZE 1 — Databáze (Neon, zdarma)

1. Založ účet na **https://neon.tech** (přes GitHub, bez karty).
2. **Create project** → název `grind`, region **Frankfurt** (EU).
3. Zkopíruj **connection string** (Dashboard → Connect → *pooled* connection,
   končí `?sslmode=require`). Vypadá jako:
   `postgresql://user:pass@ep-xxx-pooler.eu-central-1.aws.neon.tech/grind?sslmode=require`
4. Tuhle URL použiješ ve FÁZI 2 jako `DATABASE_URL`.

> Schéma se vytvoří samo — server ho aplikuje idempotentně při startu
> (`server/schema.sql`), takže žádný ruční SQL krok.

---

## FÁZE 2 — Backend (Render, zdarma)

Kód i `render.yaml` blueprint jsou hotové a na GitHubu.

1. Založ účet na **https://render.com** (přes GitHub).
2. **New → Blueprint** → vyber repo `PavelNovoselov29/Grind`.
3. Render načte `render.yaml` a zeptá se na **`DATABASE_URL`** → vlož Neon
   connection string z Fáze 1. `JWT_SECRET` se vygeneruje sám.
4. **Apply** → počkej na build. Až naskočí, dostaneš veřejnou URL,
   např. `https://grind.onrender.com`. Ověř `.../health` → má vrátit `{"ok":true}`.

> ⚠️ Render free web „usíná" po 15 min nečinnosti → první request pak ~50 s.
> Pro produkci zvaž upgrade na placený instance type (always-on) nebo Fly.io.

Appka teď běží i jako **web/PWA** na té Render URL. Otestuj ji v prohlížeči.

---

## FÁZE 3 — Zapeč backend URL do mobilního buildu

1. V `.env.mobile` přepiš `VITE_API_URL` na skutečnou Render URL.
2. Přegeneruj a syncni:
   ```bash
   npm run mobile
   ```
   (= `vite build --mode mobile` + `cap sync` do android/ i ios/)

---

## FÁZE 4 — Android (.aab pro Google Play)

**Účet:** Google Play Console — **$25 jednorázově** (https://play.google.com/console).

**Build na tomhle PC** (potřebuje Android SDK + JDK 17):

1. Nainstaluj **Android Studio** (nebo jen commandline-tools) → přijmi SDK licence,
   nainstaluj `platform-33/34` + `build-tools`. Nastav `ANDROID_HOME`.
2. Podpisový klíč už existuje: `android/upload-keystore.jks` + `android/keystore.properties`
   (obojí gitignored — **ZÁLOHUJ si je!** bez nich nejdou vydávat aktualizace).
3. Build:
   ```bash
   cd android
   ./gradlew bundleRelease
   ```
   Výsledek: `android/app/build/outputs/bundle/release/app-release.aab`
4. V Play Console → **Create app** → nahraj `.aab` do **Internal testing** →
   pak Production. Zapni **Play App Signing** (Google drží finální klíč, ty
   nahráváš „upload" klíčem = ten výše).

**Nemáš/nechceš instalovat SDK?** Postav to v cloudu přes Codemagic (viz Fáze 6).

---

## FÁZE 5 — iOS (.ipa pro App Store) — BEZ Macu

**Účet:** Apple Developer Program — **$99/rok** (https://developer.apple.com).

iOS balíček **nejde postavit na Windows** — potřebuje macOS + Xcode.
Řešení bez vlastního Macu = **Codemagic** (cloudový Mac, free ~500 min/měsíc).

1. Na **App Store Connect** zaregistruj bundle ID `com.pavelnovoselov.grind`
   a vytvoř **API key** (Users and Access → Integrations → Keys).
2. Na **https://codemagic.io** přihlas přes GitHub, přidej repo.
3. Teams → Integrations → připoj **App Store Connect** API key
   (v `codemagic.yaml` je odkazovaný jako `Grind ASC key`).
4. Spusť workflow **`ios`** → Codemagic postaví a podepíše `.ipa`,
   volitelně pošle rovnou na **TestFlight** (odkomentuj `publishing`).

---

## FÁZE 6 — Codemagic (staví oba obchody v cloudu)

`codemagic.yaml` v rootu má workflow **`android`** i **`ios`**.

- **Android v cloudu:** nahraj `upload-keystore.jks` (base64) + hesla do
  Codemagic env skupiny `android_signing` (`CM_KEYSTORE`, `CM_KEYSTORE_PASSWORD`,
  `CM_KEY_ALIAS`, `CM_KEY_PASSWORD`).
- V obou workflow přepiš `VITE_API_URL` na Render URL.

---

## Shrnutí nákladů

| Krok | Cena |
|------|------|
| Neon databáze | zdarma |
| Render backend | zdarma (usíná) / ~$7 měs. always-on |
| Codemagic CI | zdarma (~500 min/měs.) |
| Google Play | **$25 jednorázově** |
| Apple Developer | **$99 / rok** |

## Co potřebuje udělat uživatel (nedokážu za tebe)

- [ ] Založit Neon + Render účty a propojit (Fáze 1–2)
- [ ] Zaplatit Google Play $25 a Apple $99
- [ ] Nahrát artefakty do konzolí + vyplnit listingy (název, popis, screenshoty, privacy policy)
- [ ] Propojit Apple/Play účty v Codemagic (pro cloud buildy)

## Co je hotové v kódu

- [x] Capacitor projekt (android/ + ios/) s ikonami a splash z loga
- [x] Mobilní build mód (`npm run mobile`) s absolutní API URL
- [x] Nativní init (status bar, splash, Android tlačítko zpět)
- [x] Android release podpis (keystore + gradle signingConfig)
- [x] `codemagic.yaml` pro cloud build obou obchodů
- [x] `db.js` připravené na cloud Postgres (SSL), schéma se aplikuje při startu
- [x] `render.yaml` blueprint

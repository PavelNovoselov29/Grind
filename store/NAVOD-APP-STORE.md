# Návod: Grind 1.0.18 do App Store

Texty ke zkopírování jsou v `store/LISTING.md`, screenshoty v `store/shots/`.
Build nahraje a podá Codemagic sám po pushi na `main`. Ty jen zkontroluješ
a doplníš záznam v App Store Connect.

## 1. Zkontroluj build v Codemagicu

1. Otevři https://codemagic.io → appka **Grind** → poslední build workflow **Grind iOS**.
2. Musí být zelený. Když spadne, zkopíruj text chyby (nebo screenshot) a pošli mi ho.
3. Krok „Publishing" nahraje build na TestFlight a podá ho ke schválení.
   Když podání selže kvůli nevyplněnému záznamu (body 3–7), build na
   TestFlightu i tak zůstane. Po doplnění ho podáš ručně (bod 8).

## 2. Počkej na zpracování buildu

App Store Connect → **Apps → GrindFit → TestFlight**. Build 1.0.18 se objeví
do 5–30 minut se stavem „Processing", pak „Ready to Submit" nebo „Testing".

## 3. Verze 1.0.18

App Store Connect → **GrindFit → záložka Distribution → iOS App 1.0.18**.
Codemagic ji obvykle založí sám. Když tam není, klikni vlevo na **+** vedle
„iOS App" a zadej `1.0.18`.

## 4. Screenshoty

V sekci **Previews and Screenshots → iPhone 6.9" Display** přetáhni
`store/shots/iphone69-01.png` až `iphone69-06.png` (v tomhle pořadí).
Staré screenshoty smaž (najeď na ně → ×).
Apple pak sám použije stejné obrázky i pro menší iPhony.

## 5. Texty

Ze `store/LISTING.md` zkopíruj:
- **Promotional Text**
- **Description**
- **Keywords**
- **Support URL** a **Privacy Policy URL** (Privacy Policy je v záložce **App Information**)
- **What's New in This Version**

Subtitle a kategorie jsou v **App Information**. Zkontroluj, že tam je
„Workout & nutrition tracker" a „Health & Fitness".

## 6. Build k verzi

Ve verzi 1.0.18 sjeď na **Build** → **Add Build** → vyber nejnovější build 1.0.18.
(Když ho Codemagic už přiřadil, je tam vybraný.)

## 7. App Review Information

- **Sign-in required**: zaškrtni a vyplň e-mail a heslo testovacího účtu.
  Účet si nejdřív založ v appce (Sign up). Heslo nikomu neposílej e-mailem.
- **Notes**: zkopíruj odstavec z `store/LISTING.md`.
- **Contact**: jméno, e-mail, telefon.

**App Privacy** (záložka vlevo): když dotazník ještě není vyplněný, odpověz
podle sekce „App Privacy" v `store/LISTING.md`.

## 8. Odeslat ke schválení

Když Codemagic podání nedokončil: nahoře ve verzi 1.0.18 klikni
**Add for Review** → **Submit to App Review**.
Verze se pak jmenuje „Waiting for Review". Apple obvykle odpoví do 1–2 dnů.
Po schválení vyjde sama (nastavené „Automatically release").

## Když Apple appku zamítne

Přijde zpráva v **App Store Connect → App Review** (a e-mail). Zkopíruj mi
celý text zamítnutí a připravím opravu i odpověď.

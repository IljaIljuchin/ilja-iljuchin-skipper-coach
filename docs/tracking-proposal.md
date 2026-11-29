# Sledování plavby (tracking) – minimalistický návrh

Stav: návrh, nic není nasazeno. Stránka `/tracking` nebude nikde odkazovaná, bude mít `noindex` a nebude v `sitemap.xml`.
Vzor: https://skolajachtingu.cz/tracking/ (poslední poloha, rychlost, kurz, mapa s plánovanou a skutečnou trasou).

## Jak to funguje

```
 Zařízení na lodi                     Web (Vercel)                         Návštěvník
 ───────────────────                  ──────────────────────               ──────────────────────
 Traccar Client (Android/iPhone) ─┐   /api/track  (zápis, tajný klíč)       /tracking
 starý Android bez SIM přes Wi-Fi ├─► ukládá body do úložiště  ◄── čtení ── mapa OSM + OpenSeaMap
 Garmin Quatix 8 (viz níže)      ─┘   /api/track?read (čtení, jen JSON)     plánovaná trasa (GPX)
                                                                            skutečná trasa a poslední bod
```

1. **Zařízení** posílá polohu každých 5 minut (nebo po 200 m) na `https://www.iljuchin.com/api/track` s tajným klíčem.
   Bez signálu body ukládá do fronty a odešle je, jakmile je síť (Traccar Client to umí sám).
2. **Úložiště**: malá serverová funkce na Vercelu (`api/track.js`, bez build kroku) zapisuje body do databáze
   Upstash Redis (Vercel Marketplace, bezplatný tarif stačí: plavba = stovky až tisíce bodů).
3. **Stránka `/tracking`**: Leaflet (knihovna uložená přímo na webu, ne z CDN), podklad OpenStreetMap,
   vrstva OpenSeaMap (bóje, majáky, plavební značky), plánovaná trasa ze souboru GPX, skutečná trasa
   a poslední poloha s časem, rychlostí a kurzem. Obnovuje se sama každé 2 minuty.

## Zařízení – doporučení

| Zařízení | Jak | Hodnocení |
|---|---|---|
| **Starý Android bez SIM** + Traccar Client | Trvale na lodi u 12V, připojený na Wi-Fi (hotspot mobilu, Starlink, marina). Bez Wi-Fi sbírá body a pošle je později. | **Doporučuji jako hlavní.** Nezávislý na vašem mobilu, nevybíjí ho, levný. |
| Váš mobil + Traccar Client (Android i iPhone) | Stejná aplikace, posílá přes mobilní data. | Dobrá záloha. iPhone na pozadí občas omezuje polohu. |
| GPSLogger (Android) | Alternativa k Traccar Clientu, umí poslat na vlastní URL. | Jen pokud by Traccar nevyhovoval. |
| **Garmin Quatix 8 (ne Pro)** | Nemá LTE ani satelit; polohu posílá jen přes spárovaný mobil. Garmin LiveTrack dává jen odkaz na stránku Garminu, data na vlastní web nepustí. Šlo by to vlastní aplikací Connect IQ (přes mobil). | **Nedoporučuji** pro start. Stejně potřebuje mobil se signálem, tak rovnou použijeme mobil. Případně později. |

Bez signálu na moři: Traccar Client si body drží (i dny) a odešle je v pořadí, jak se zařízení připojí. Na mapě se trasa
doplní zpětně. Skutečně živé sledování na otevřeném moři by vyžadovalo satelit (Garmin inReach, Quatix 8 Pro, Starlink).

## Plánovaná trasa

OpenSeaMap (map.openseamap.org) → Trip planner → zakreslit trasu → export GPX → uložit do repozitáře jako
`assets/tracking/<plavba>.gpx`. Stránka ji vykreslí přerušovanou čarou, body trasy s názvy (např. Kaštela, Palermo).

## Co je potřeba změnit na webu

- `tracking.html` (+ `cs/tracking.html`), `noindex`, bez odkazu v navigaci, mimo sitemapu.
- `api/track.js` – zápis (POST/GET z Traccar Clientu, kontrola klíče) a čtení (JSON bodů dané plavby).
- `assets/js/tracking.js`, `assets/vendor/leaflet/` (vlastní kopie knihovny, CSP zůstává bez cizích skriptů).
- `vercel.json` – CSP: povolit dlaždice `tile.openstreetmap.org` a `tiles.openseamap.org`.
- **Ochrana osobních údajů** – doplnit OpenStreetMap/OpenSeaMap (prohlížeč návštěvníka načítá dlaždice z jejich serverů)
  a Upstash (uložení polohy lodi). V obou jazycích + PDF.
- Proměnné prostředí ve Vercelu: `TRACK_TOKEN` (tajný klíč pro zápis), přístup k Upstash. Nic tajného v repozitáři (je veřejný).
- Testy: stránka se načte, `/api/track` bez klíče vrátí 401.

## Soukromí a bezpečnost

- Zápis jen s tajným klíčem; čtení veřejné, ale jen pro aktivní plavbu.
- Volitelně **zpoždění** zobrazení (např. o 1–2 hodiny) a skrytí přesné polohy v přístavu.
- Po skončení plavby lze trasu nechat jako záznam do logbooku (navazuje na stránku Runs).

## Opakované použití pro každou plavbu (bez programování)

Stránka i nástroje zůstávají stejné, mění se jen data. Plavbu určuje odkaz:

```
https://www.iljuchin.com/tracking/kastela-gibraltar-2026
https://www.iljuchin.com/tracking/baltic-2027-x7k2      ← klientská plavba, odkaz zná jen klient
```

- **Zařízení posílají body pořád stejně** (mobil, záložní Android). Neví nic o plavbách.
- **Plavba = krátký záznam** v `assets/tracking/voyages.json`: adresa (slug), název, od–do (datum a čas),
  která zařízení, plánovaná trasa (GPX), zpoždění zobrazení. Stránka podle adresy vezme jen body
  daných zařízení v daném časovém okně. Co je mimo okno nějaké plavby, se nikdy nezobrazí.
- **Nová plavba** = přidat záznam a GPX (5 minut, udělám já, nebo později jednoduchý formulář jen pro vás).
- Klientské plavby mají v adrese náhodný kus, aby je nikdo neuhodl; po skončení zůstanou jako záznam,
  nebo se smažou (rozhodneme v detailech).

## Rozhodnutí majitele (2026-11-29)

1. Hlavní zařízení: **váš mobil** (Traccar Client); **starý Android záloha**. Hodinky zaznamenávají vlastní stopu
   v úsporném režimu, na web je neposíláme.
2. **Zpoždění 60 minut** (detaily doladíme).
3. Upstash a Vercel **jen pokud zdarma**: Upstash free tarif má pevné limity (při překročení odmítá, neúčtuje),
   Vercel funkce v rámci stávajícího tarifu. Nic placeného se nezapíná.
4. Vítr: ne, do backlogu.
5. Ochrana osobních údajů: upravit hned po otestování na dev, před schválením do produkce.

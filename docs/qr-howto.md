# QR kódy – návod

Jak navrhnout a vygenerovat sledovaný QR kód do nabídky, na poster nebo do prezentace a jak potom zjistit, kolikrát ho někdo naskenoval. Technická pravidla jsou anglicky v [qr-links.md](qr-links.md), rizika v [qr-links-risk-analysis.md](qr-links-risk-analysis.md).

## Jak to funguje

Kód vede na adresu `https://www.iljuchin.com/qr/<cíl>/<štítek>`. Web sken spočítá a návštěvníka hned přesměruje dál.

**Cíl** říká, kam kód vede:

| Cíl | Kam vede |
|---|---|
| `li` | LinkedIn |
| `fb` | Facebook |
| `web` | www.iljuchin.com/cs (s parametry UTM) |
| `call` | cal.com, konzultace Leadership at Sea |

**Štítek** říká, ve kterém materiálu kód je, například `offer-fleet-2026-12`. Skládá se ze čtyř částí:

```
<druh>-<téma>-<rok>-<měsíc>[-v2]
```

- **Druh** (anglicky): `offer` (nabídka), `poster`, `pdf` (PDF průvodce), `article` (článek), `presentation` (prezentace), `card` (vizitka, leták).
- **Téma**: 1 až 3 anglická slova, například `fleet`, `las`, `racing`, `six-competencies`.
- **Rok a měsíc** vzniku materiálu, například `2026-12`.
- **Verze**: `-v2`, `-v3` jen při výrazné změně materiálu. První verze příponu nemá.

Štítky se nikde předem nezakládají. Web spočítá jakýkoli platný štítek. Do registru je zapisujeme jen proto, abychom věděli, co který štítek znamená.

## 1. Vytvoření QR kódu na vašem Macu (doporučeno)

Na Macu je připravený skript, který se zeptá na všechno potřebné, sestaví štítek, zkontroluje ho, vytvoří obrázky PNG a zapíše štítek do registru.

**Jednou na začátku** (stáhne knihovnu pro QR kódy):

```sh
cd ~/Developer/ilja-iljuchin-skipper-coach/tools
npm ci
```

**Pokaždé**:

```sh
cd ~/Developer/ilja-iljuchin-skipper-coach
git switch dev && git pull --ff-only
node tools/qr.mjs
```

Skript se postupně zeptá na tyto údaje. Enter potvrdí hodnotu v závorce.

```
Targets, separated by commas [li, fb]:        cíle, např. li, fb nebo web
Kind [offer]:                                 druh materiálu
Topic, 1 to 3 English words:                  téma anglicky, např. six competencies
Year and month the material is made [2026-12]:
Version (empty for the first one, or 2, 3 …):
Short description for the registry:           krátký popis, např. Nabídka pro flotilu
```

Co skript udělá:

- vytvoří pro každý cíl jeden obrázek `tools/out/qr-<cíl>-<štítek>.png`: 1200 × 1200 px, tmavě modrý na bílém, s bílým okrajem;
- přidá řádek do registru v `docs/qr-links.md`, oddíl *5. Label registry*;
- otevře složku `tools/out` ve Finderu.

Neplatný štítek nebo neznámý cíl skript odmítne a nic nevytvoří.

Další možnosti:

```sh
node tools/qr.mjs li offer-fleet-2026-12   # jeden kód, když štítek už znáte
node tools/qr.mjs --all                    # znovu všechny kódy z registru
```

**Nakonec** zapište do registru název souboru materiálu (sloupec *material file*) a změnu uložte:

```sh
git add docs/qr-links.md
git commit -m "QR: poster-six-competencies-2027-01"
git push
```

Obrázky PNG se do repozitáře neukládají. Kdykoli je znovu vytvoříte příkazem `--all`.

## 2. Vložení do materiálu

- Kód vložte v tištěné velikosti **alespoň 2 × 2 cm**. Bílý okraj kolem kódu neořezávejte.
- Pod kód napište krátkou adresu, například `www.iljuchin.com/qr/li/offer-fleet-2026-12`. Kdo nemůže skenovat, opíše ji. Zároveň tak lidé poznají, kdyby někdo kód na posteru přelepil jiným.
- Do kódu nevkládejte logo.

## 3. Kontrola před tiskem nebo odesláním

1. Naskenujte kód telefonem z náhledu PDF nebo z vytištěného zkušebního výtisku. Musí se otevřít správná stránka.
2. Za minutu se podívejte do statistik (níže), že u štítku přibyl 1 sken.
3. V registru změňte stav z `draft` na `active`.

## Proč ne online generátor

Online generátory také fungují. Můžete do nich vložit adresu `https://www.iljuchin.com/qr/<cíl>/<štítek>` a nastavit barvu `#2B4A7A`. Mají ale tyto nevýhody:

- Mnoho bezplatných generátorů nevloží do kódu přímo vaši adresu, ale svou vlastní přesměrovací adresu. Ta může po zkušební době přestat fungovat, nebo sbírat data o lidech, kteří skenují.
- Online generátor nezkontroluje štítek a nezapíše ho do registru.

Pokud online generátor přesto použijete, zvolte **statický** kód (ne „dynamický“). Pak kód naskenujte a ověřte, že vede přímo na `www.iljuchin.com/qr/…`.

## 4. Statistiky

### a) Na Macu skriptem (nejrychlejší)

```sh
cd ~/Developer/ilja-iljuchin-skipper-coach
node tools/qr-stats.mjs                       # přehled: cíle, materiály, posledních 14 dní
node tools/qr-stats.mjs offer-fleet-2026-12   # jeden materiál po dnech (60 dní)
node tools/qr-stats.mjs --days 30             # delší denní přehled
```

Ukázka výstupu:

```
By target (all time)
  li     12
  fb     5
  ...
By material and target (all time)
  offer-fleet-2026-12                        li     7
  offer-fleet-2026-12                        fb     3
By day (UTC, last 14 days, days with scans only)
  day         li    fb    web   call  total
  2027-01-15  2     1     0     0     3
```

Skript potřebuje soubor `tools/.env` s adresou databáze a tokenem **jen pro čtení**. Ten je na vašem Macu už připravený a git ho ignoruje. Na novém počítači ho vytvořte takto:

1. Upstash console → databáze → **REST API**.
2. Zkopírujte `UPSTASH_REDIS_REST_URL` a **Read-Only Token**.
3. Vložte je do `tools/.env`:

   ```
   KV_REST_API_URL=https://….upstash.io
   KV_REST_API_READ_ONLY_TOKEN=…
   ```

Token jen pro čtení nemůže nic změnit ani smazat. Přesto ho nikam neposílejte a nedávejte do repozitáře.

Volba `--preview` ukáže testovací data náhledů (klíče `preview:qr:*`), ne skutečné skeny.

### b) V prohlížeči (Upstash console)

1. https://console.upstash.com → databáze → **Data Browser**.
2. Do vyhledávání napište vzor klíče:

| Vzor | Co ukáže |
|---|---|
| `qr:t:*` | celkem skenů podle cíle (`qr:t:li`, `qr:t:fb` …) |
| `qr:l:*` | celkem podle cíle a materiálu (`qr:l:li:offer-fleet-2026-12`) |
| `qr:l:*:offer-fleet-2026-12` | jeden materiál, všechny cíle |
| `qr:ld:*:offer-fleet-2026-12` | jeden materiál po dnech |
| `qr:d:*` | po dnech a cílech |
| `qr:invalid` | skeny s chybným štítkem |
| `qr:overflow` | skeny nových štítků nad stropem 200 |

Klíče začínající `preview:` jsou testovací data, ty ignorujte.

### Co čísla znamenají

- **Číslo je sken, ne člověk.** Kdo naskenuje dvakrát, započítá se dvakrát.
- Roboti, náhledy odkazů a kontrola dostupnosti (UptimeRobot) se nepočítají. Některé bezpečnostní filtry e-mailů se ale započítat mohou.
- Kód naskenovaný z PDF na obrazovce se počítá stejně jako vytištěný.
- Dny jsou v čase UTC: sken po půlnoci UTC (v zimě po 1:00 v Praze) patří k dalšímu dni.
- Cloudflare Web Analytics zatím nezobrazuje UTM parametry. Co člověk po skenu dělal na webu, se zatím nedozvíte.
- Spolehlivější než absolutní čísla je porovnání materiálů mezi sebou.

## Nový cíl (například plavby)

Nový cíl, třeba odkaz na stránku Plavby, vyžaduje změnu kódu v `api/_qr.js` a nasazení. Postup je v [qr-links.md](qr-links.md), oddíl 6.

Cíl, který už je vytištěný, nikdy nemažte. Když se stránka přesune, jen změňte jeho adresu.

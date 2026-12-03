# Nová plavba – krok za krokem

Admin (`/admin`) je v angličtině; názvy polí a tlačítek níže jsou proto anglicky.

Fakta jsou **jen v adminu** (`/admin`), texty jsou **jen v HTML**. Nic se nezadává dvakrát.

Tajné věci jsou **jen v adminu**: ID plavby (odkaz na sledování `/tracking/<ID>`), klíč k počasí a odkaz pro posádku (`/crew/<ID>#<klíč>`). Repozitář je veřejný, do HTML ani do dokumentace je nikdy nepište. Veřejné stránky znají jen název stránky (`__PAGE__`).

```
ADMIN (/admin)                      HTML v repozitáři
─────────────────────────────       ─────────────────────────────────────────────
Název, termín, loď, zařízení,       voyages/<PAGE>.html        ← EN stránka (texty)
trasa GPX, zastávky, počasí,        cs/voyages/<PAGE>.html     ← CZ stránka (texty)
Voyage page = /voyages/<PAGE>       voyages.html               ← EN karta v přehledu
        │                           cs/voyages.html            ← CZ karta v přehledu
        └────── PAGE ──────────────►  data-page="<PAGE>"  (ve všech 4 souborech)
```

## Jediná proměnná

| Proměnná | Co to je | Odkud ji vezmete | Příklad |
|---|---|---|---|
| `__PAGE__` | krátká adresa stránky, kterou si vymyslíte | sami, malá písmena, čísla, pomlčky | `scotland-faroes-2028` |

ID plavby si admin vytvoří sám z `__PAGE__` a náhodné koncovky (`scotland-faroes-2028-<12 znaků>`); do HTML nepatří.

## Šablony (`docs/voyage-templates/`)

| Soubor | Kam ho zkopírovat |
|---|---|
| `voyage-en.html` | `voyages/__PAGE__.html` |
| `voyage-cs.html` | `cs/voyages/__PAGE__.html` |
| `card-en.html` | vložit do `voyages.html` |
| `card-cs.html` | vložit do `cs/voyages.html` |

V šablonách: `__PAGE__` nahradit (Najít a nahradit v celém souboru), **✏️** = sem napište text (✏️ pak smažte), **⛔** = neměnit.
Prvky s `data-field="…"` (název, zastávky · loď, termín, loď, start a cíl, měsíc) **nikdy nevyplňujte** – plní je admin.

## Postup

### Krok 1 – Admin
1. `/admin` → **New voyage**.
2. Zvolte `__PAGE__`, např. `scotland-faroes-2028`, a vyplňte *Voyage page* = `/voyages/scotland-faroes-2028` (**před prvním uložením**, z ní vznikne ID plavby).
3. Vyplnit: *Name* (např. `Scotland & Faroes 2028`), *Start*, *End*, *Boat*, *Device*.
4. Nahrát GPX z OpenSeaMap; kliknutím do mapy přidat zastávky **v pořadí plavby** (start → … → cíl).
5. *Show weather on the map* jen pokud chcete odkaz s počasím, *Crew page* jen pokud chcete stránku pro posádku. **Save.**

### Krok 2 – Stránky plavby (EN + CZ)
1. Zkopírujte `docs/voyage-templates/voyage-en.html` → `voyages/scotland-faroes-2028.html`.
2. Zkopírujte `docs/voyage-templates/voyage-cs.html` → `cs/voyages/scotland-faroes-2028.html`.
3. V **obou**: Najít a nahradit `__PAGE__` → `scotland-faroes-2028`.
4. Přepsat všechna ✏️: *description* v hlavičce, cíle, co vás čeká, etapy (jeden `<article>` = jedna etapa), počasí (jeden `<li>` = jeden údaj), v boxu *Crew* a *Distance*.
5. Stav posádky: kompletní = nechat (čekací listina). Hledám posádku = nahradit blokem **OPEN** níže.

### Krok 3 – Karty v přehledu (EN + CZ)
1. Obsah `card-en.html` vložit do `voyages.html` dovnitř `<div class="voyage-cards" id="planned-list">`, před jeho `</div>`.
2. Obsah `card-cs.html` vložit do `cs/voyages.html` na stejné místo.
3. V obou nahradit `__PAGE__` a ✏️ (jedna věta, vzdálenost, stav posádky: *complete* / *kompletní* nebo např. *2 places free* / *2 volná místa*). Měsíc a loď doplní admin. Karty řaďte podle data.

### Krok 4 – Kontrola a nasazení
```
python3 scripts/check_voyages.py      # musí napsat "Voyage check OK"
git add -A
git commit -m "Voyage: Scotland & Faroes 2028"   # kontrola běží i tady a commit zastaví
git push origin dev
```
Zkontrolovat náhled na Vercelu (EN i CZ stránka, přehled), pak nasazení: `git push origin dev:main`.

## Kontrolní seznam
- [ ] Admin: plavba uložená, *Voyage page* vyplněná, zastávky v pořadí, loď vyplněná
- [ ] `voyages/__PAGE__.html` **a** `cs/voyages/__PAGE__.html`
- [ ] Karta v `voyages.html` **a** `cs/voyages.html`
- [ ] Všude `data-page="__PAGE__"` (bez koncovky, nikdy ID plavby)
- [ ] Žádné `✏️`, `__PAGE__`; soubor začíná `<!doctype html>`
- [ ] `python3 scripts/check_voyages.py` → OK

Kontrola `scripts/check_voyages.py` hlídá body 2–4 automaticky (při commitu i na GitHubu, krok „Voyage pages“) a zastaví commit, ve kterém je odkaz na sledování nebo pro posádku s ID plavby.

## Blok OPEN (hledám posádku)
Nahradí v boxu `<p class="voyage-status">…</p>` a `<div class="voyage-actions">…</div>`:

EN:
```html
    <p class="voyage-status">2 places free</p>
    <div class="voyage-actions">
      <a class="cta" data-form="enquiry" data-voyage="__PAGE__" data-ask="join" href="https://tally.so/r/5X1Xvb?voyage=__PAGE__&amp;ask=join" target="_blank" rel="noopener noreferrer">Join the crew<span class="visually-hidden"> (opens in a new tab)</span></a>
      <a class="card-link" data-form="enquiry" data-voyage="__PAGE__" data-ask="price" href="https://tally.so/r/5X1Xvb?voyage=__PAGE__&amp;ask=price" target="_blank" rel="noopener noreferrer">Price on request<span class="visually-hidden"> (opens in a new tab)</span></a>
    </div>
```
CZ:
```html
    <p class="voyage-status">2 volná místa</p>
    <div class="voyage-actions">
      <a class="cta" data-form="enquiry" data-voyage="__PAGE__" data-ask="join" href="https://tally.so/r/dbxbjN?voyage=__PAGE__&amp;ask=join" target="_blank" rel="noopener noreferrer">Přihlásit se<span class="visually-hidden"> (otevře se v novém okně)</span></a>
      <a class="card-link" data-form="enquiry" data-voyage="__PAGE__" data-ask="price" href="https://tally.so/r/dbxbjN?voyage=__PAGE__&amp;ask=price" target="_blank" rel="noopener noreferrer">Cena na dotaz<span class="visually-hidden"> (otevře se v novém okně)</span></a>
    </div>
```
Ve spodním bloku stránky (`page-bridge`) upravte text a tlačítko stejně. ID formulářů Tally jsou na jednom místě: `assets/js/voyage.js` (FORMS).

## Stránka pro posádku
V adminu: plavba → **Edit** → zaškrtnout *Crew page* a vyplnit:
- *Crew links*, jeden řádek = jeden odkaz: `Dokumenty | Crew Brief a Passage Plan | https://drive.google.com/…` (bez https odkazu se zobrazí jen text),
- *Timeline*, jeden řádek = jeden krok: `Únor 2027 | doplatek, osobní schůzka`.

Save → v seznamu tlačítko **Crew link** zkopíruje odkaz `https://www.iljuchin.com/crew/<ID>#<klíč>` (česky se prohlížeč přepne sám na `/cs/crew/…`). Kdo nemá odkaz, stránku neuvidí; odškrtnutím *Crew page* přestane platit. Odkaz zná každý, komu ho pošlete: žádné platby, čísla účtů, telefony ani jména. Dokumenty `.docx` do repozitáře nikdy.

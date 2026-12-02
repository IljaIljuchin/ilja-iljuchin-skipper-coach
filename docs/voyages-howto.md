# Nová plavba – krok za krokem

Admin (`/admin`) je v angličtině; názvy polí a tlačítek níže jsou proto anglicky.

Fakta jsou **jen v adminu** (`/admin`), texty jsou **jen v HTML**. Nic se nezadává dvakrát.

```
ADMIN (/admin)                      HTML v repozitáři
─────────────────────────────       ─────────────────────────────────────────────
Název, termín, loď, zařízení,       voyages/<PAGE>.html        ← EN stránka (texty)
trasa GPX, zastávky, počasí,        cs/voyages/<PAGE>.html     ← CZ stránka (texty)
Voyage page                         voyages.html               ← EN karta v přehledu
        │                           cs/voyages.html            ← CZ karta v přehledu
        └──── VOYAGE_ID ───────────►  data-track="<VOYAGE_ID>"  (ve všech 4 souborech)
```

## Dvě proměnné, které musíte znát

| Proměnná | Co to je | Odkud ji vezmete | Příklad |
|---|---|---|---|
| `__VOYAGE_ID__` | ID plavby v adminu (s náhodnou koncovkou) | `/admin` → *Copy link* → část za `/tracking/` | `scotland-faroes-2028-9065cd` |
| `__PAGE__` | krátká adresa stránky, kterou si vymyslíte | sami, malá písmena, čísla, pomlčky | `scotland-faroes-2028` |

⚠️ Nejčastější chyba: do `data-track` patří **`__VOYAGE_ID__`** (s koncovkou), ne `__PAGE__`.

## Šablony (`docs/voyage-templates/`)

| Soubor | Kam ho zkopírovat |
|---|---|
| `voyage-en.html` | `voyages/__PAGE__.html` |
| `voyage-cs.html` | `cs/voyages/__PAGE__.html` |
| `card-en.html` | vložit do `voyages.html` |
| `card-cs.html` | vložit do `cs/voyages.html` |

V šablonách: `__VOYAGE_ID__` a `__PAGE__` nahradit (Najít a nahradit v celém souboru), **✏️** = sem napište text (✏️ pak smažte), **⛔** = neměnit.
Prvky s `data-field="…"` (název, zastávky · loď, termín, loď, start a cíl, měsíc) **nikdy nevyplňujte** – plní je admin.

## Postup

### Krok 1 – Admin
1. `/admin` → **New voyage**.
2. Vyplnit: *Name* (např. `Scotland & Faroes 2028`), *Start*, *End*, *Boat*, *Device*.
3. Nahrát GPX z OpenSeaMap; kliknutím do mapy přidat zastávky **v pořadí plavby** (start → … → cíl).
4. *Show weather on the map* jen pokud chcete odkaz s počasím. **Save.**
5. V seznamu *Copy link* → z `https://www.iljuchin.com/tracking/scotland-faroes-2028-9065cd` si poznamenejte `__VOYAGE_ID__` = `scotland-faroes-2028-9065cd`.

### Krok 2 – Stránky plavby (EN + CZ)
1. Zvolte `__PAGE__`, např. `scotland-faroes-2028`.
2. Zkopírujte `docs/voyage-templates/voyage-en.html` → `voyages/scotland-faroes-2028.html`.
3. Zkopírujte `docs/voyage-templates/voyage-cs.html` → `cs/voyages/scotland-faroes-2028.html`.
4. V **obou**: Najít a nahradit `__VOYAGE_ID__` → `scotland-faroes-2028-9065cd`, `__PAGE__` → `scotland-faroes-2028`.
5. Přepsat všechna ✏️: *description* v hlavičce, cíle, co vás čeká, etapy (jeden `<article>` = jedna etapa), počasí (jeden `<li>` = jeden údaj), v boxu *Crew* a *Distance*.
6. Stav posádky: kompletní = nechat (čekací listina). Hledám posádku = nahradit blokem **OPEN** níže.

### Krok 3 – Karty v přehledu (EN + CZ)
1. Obsah `card-en.html` vložit do `voyages.html` dovnitř `<div class="voyage-cards" id="planned-list">`, před jeho `</div>`.
2. Obsah `card-cs.html` vložit do `cs/voyages.html` na stejné místo.
3. V obou nahradit `__VOYAGE_ID__`, `__PAGE__` a ✏️ (jedna věta, vzdálenost, stav posádky: *complete* / *kompletní* nebo např. *2 places free* / *2 volná místa*). Měsíc a loď doplní admin. Karty řaďte podle data.

### Krok 4 – Admin
`/admin` → plavba → **Edit** → *Voyage page* = `/voyages/scotland-faroes-2028` → Save. (Sledování pak ukáže „O plavbě“.)

### Krok 5 – Kontrola a nasazení
```
python3 scripts/check_voyages.py      # musí napsat "Voyage check OK"
git add -A
git commit -m "Voyage: Scotland & Faroes 2028"   # kontrola běží i tady a commit zastaví
git push origin dev
```
Zkontrolovat náhled na Vercelu (EN i CZ stránka, přehled), pak nasazení: `git push origin dev:main`.

## Kontrolní seznam
- [ ] Admin: plavba uložená, zastávky v pořadí, loď vyplněná
- [ ] `voyages/__PAGE__.html` **a** `cs/voyages/__PAGE__.html`
- [ ] Karta v `voyages.html` **a** `cs/voyages.html`
- [ ] Všude `data-track="__VOYAGE_ID__"` (s koncovkou z adminu)
- [ ] Žádné `✏️`, `__VOYAGE_ID__`, `__PAGE__`; soubor začíná `<!doctype html>`
- [ ] Admin: *Voyage page* vyplněná
- [ ] `python3 scripts/check_voyages.py` → OK

Kontrola `scripts/check_voyages.py` hlídá body 2–5 automaticky (při commitu i na GitHubu, krok „Voyage pages“).

## Blok OPEN (hledám posádku)
Nahradí v boxu `<p class="voyage-status">…</p>` a `<div class="voyage-actions">…</div>`:

EN:
```html
    <p class="voyage-status">2 places free</p>
    <div class="voyage-actions">
      <a class="cta voyage-live" href="#" hidden>Follow live</a>
      <a class="cta" data-form="enquiry" data-voyage="__PAGE__" data-ask="join" href="https://tally.so/r/5X1Xvb?voyage=__PAGE__&amp;ask=join" target="_blank" rel="noopener noreferrer">Join the crew<span class="visually-hidden"> (opens in a new tab)</span></a>
      <a class="card-link" data-form="enquiry" data-voyage="__PAGE__" data-ask="price" href="https://tally.so/r/5X1Xvb?voyage=__PAGE__&amp;ask=price" target="_blank" rel="noopener noreferrer">Price on request<span class="visually-hidden"> (opens in a new tab)</span></a>
    </div>
```
CZ:
```html
    <p class="voyage-status">2 volná místa</p>
    <div class="voyage-actions">
      <a class="cta voyage-live" href="#" hidden>Sledovat živě</a>
      <a class="cta" data-form="enquiry" data-voyage="__PAGE__" data-ask="join" href="https://tally.so/r/dbxbjN?voyage=__PAGE__&amp;ask=join" target="_blank" rel="noopener noreferrer">Přihlásit se<span class="visually-hidden"> (otevře se v novém okně)</span></a>
      <a class="card-link" data-form="enquiry" data-voyage="__PAGE__" data-ask="price" href="https://tally.so/r/dbxbjN?voyage=__PAGE__&amp;ask=price" target="_blank" rel="noopener noreferrer">Cena na dotaz<span class="visually-hidden"> (otevře se v novém okně)</span></a>
    </div>
```
Ve spodním bloku stránky (`page-bridge`) upravte text a tlačítko stejně. ID formulářů Tally jsou na jednom místě: `assets/js/voyage.js` (FORMS).

## Stránka pro posádku
Neveřejná CZ stránka `cs/voyages/__PAGE__-posadka-<náhodných 6 znaků>.html` (vzor: `cs/voyages/baltic-seal-2027-posadka-a9810f.html`): jen odkazy (Google Drive, Crew List, sledování) a harmonogram. Repozitář je veřejný: žádné platby, čísla účtů, telefony ani jména. Dokumenty `.docx` do repozitáře nikdy.

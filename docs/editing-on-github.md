# Úpravy webu jen v GitHubu – návod

Celý web se dá upravovat v prohlížeči na github.com, bez Claude a bez počítače s nainstalovanými nástroji. Repozitář: https://github.com/IljaIljuchin/ilja-iljuchin-skipper-coach

## Jak to funguje (jednou si přečíst)

```
  vy upravíte soubor na větvi dev
        │
        ▼
  dev ──► GitHub sám: datum „Last updated“, sitemap, FAQ data, PDF (Site upkeep)
        │      ──► kontroly (Static checks, Post-deploy checks) + náhled na Vercelu
        ▼
  Pull request dev → main  ──►  Merge  ──►  www.iljuchin.com (produkce)
                                       └─►  dev se sám posune na main (nerozcházejí se)
```

- **`dev`** = pracovní větev. Každá změna tady vytvoří **náhled** (preview) na Vercelu, web se nemění.
- **`main`** = produkce, www.iljuchin.com. Na `main` se nikdy nepíše přímo, jen přes pull request z `dev`.
- **Site upkeep** (GitHub Action) po každé změně na `dev` doplní, co dřív dělal lokální hook: datum „Last updated“ v patičce, `<lastmod>` v `sitemap.xml`, strukturovaná data FAQ pro Google, `?v=` u CSS/JS a PDF zásad ochrany soukromí. Přidá k tomu jeden vlastní commit „Site upkeep…“. To je v pořádku.
- Po sloučení do `main` se `dev` **sám** posune na stejný stav (Site upkeep → *Move dev forward to main*). Nic nesynchronizujete ručně.

## 1. Změna textu (nejčastější)

1. Otevřete repozitář na GitHubu.
2. Vlevo nahoře přepněte větev: tlačítko s názvem větve (obvykle `main`) → vyberte **`dev`**.
   ⚠️ Vždy zkontrolujte, že tam je `dev`, než začnete psát.
3. Najděte soubor, např. `coach.html` (anglicky) a `cs/coach.html` (česky). Hledání: klávesa `t` a napište název.
4. Vpravo nahoře ikona **tužky** (Edit this file).
5. Najděte text (Ctrl/Cmd + F) a přepište ho. Měňte **jen text mezi značkami**, ne `<…>` kolem.
6. Vpravo nahoře **Commit changes…** → napište krátce, co jste změnil (např. `Coach: nová věta v úvodu`) → zvolte **Commit directly to the `dev` branch** → **Commit changes**.
7. **Stejnou změnu udělejte i v druhém jazyce** (EN ↔ CZ). Každý text existuje dvakrát.

Tip: víc souborů najednou – na stránce repozitáře (větev `dev`) stiskněte klávesu **`.`** (tečka). Otevře se editor v prohlížeči (github.dev): upravíte víc souborů, vlevo ikona větve → napíšete zprávu → **Commit & Push**. Před tím vlevo dole zkontrolujte, že je vybraná větev `dev`.

## 2. Kontrola náhledu

1. Záložka **Actions**: počkejte, až všechno pro váš poslední commit doběhne zeleně (cca 5 minut):
   *Site upkeep*, *Static checks*, *Post-deploy checks*.
2. Náhled: na stránce repozitáře u posledního commitu klikněte na zelenou fajfku / ikonu Vercel → **View deployment** (nebo v pull requestu níže). Náhled je chráněný přihlášením do Vercelu.
3. Projděte změněné stránky EN i CZ, na počítači i na telefonu.

## 3. Nasazení do produkce (pull request)

1. Záložka **Pull requests** → **New pull request**.
2. Nahoře: **base: `main`** ← **compare: `dev`**. → **Create pull request** → název (např. `Coach: nové texty`) → **Create pull request**.
3. Dole počkejte, až jsou všechny kontroly zelené (HTML validation, Broken links, Playwright…).
4. **Merge pull request** → **Confirm merge**. Používejte vždy *Create a merge commit* (ostatní možnosti jsou vypnuté, protože by `dev` a `main` rozdělily).
5. Za 1–2 minuty je změna na www.iljuchin.com. `dev` se posune sám.
6. **Nemazat větev `dev`**, i kdyby to GitHub po sloučení nabízel.

## 4. Co dělat, když je něco červené

| Co hlásí | Co to znamená | Co udělat |
|---|---|---|
| **HTML validation** | překlep ve značkách (chybějící `</p>`, uvozovka) | v detailu je soubor a řádek; opravit na `dev` |
| **Broken links** | nefunkční odkaz | opravit odkaz; když cizí web jen blokuje roboty (např. openseamap.org), přidat `--exclude` do `.github/workflows/static-checks.yml` |
| **Voyage pages** | chybí CZ/EN stránka plavby, karta nebo je v HTML tajný odkaz | text chyby říká co; návod `docs/voyages-howto.md` |
| **Playwright – visual** (`visual: coach-band` apod.) | změnil se vzhled pruhu s fotkou (typicky delší/kratší text v pruhu změní jeho výšku) | když je změna záměrná: Actions → běh *Post-deploy checks* → dole **Artifacts** → stáhnout `visual-screenshots` → najít PNG (`phone/…` nebo `desktop/…`) → na `dev` ve složce `tests/e2e/__screenshots__/phone/` (nebo `desktop/`) **Add file → Upload files** → nahrát se stejným názvem → Commit to `dev` |
| **Playwright – jiný test** | něco na webu nefunguje (odkaz, jazyk, PDF, sledování) | otevřít detail, název testu říká co; když nevíte, zeptat se |
| **Production check** (e-mail ráno) | denní kontrola živého webu selhala | Actions → *Production check* → detail; často výpadek cizí služby, druhý den sám zezelená |
| **Site upkeep** | nepodařilo se doplnit datum/PDF | spustit znovu: Actions → běh → **Re-run jobs**; když opakovaně, zeptat se |

## 5. Pravidla (stručně)

- **Každý text EN i CZ.** Pojmy podle `docs/cs-glossary.md`.
- **FAQ:** měňte jen viditelné otázky a odpovědi; data pro Google se upraví sama.
- **Neměnit ručně:** `?v=…` u CSS/JS, `<time class="last-updated">`, `<lastmod>` v sitemapě, blok `FAQPage` v `<head>`.
- **Plavby:** fakta (termín, loď, trasa, zastávky) jen v `/admin` na www.iljuchin.com; v HTML jen texty. Nikdy do HTML nevkládat odkaz `/tracking/…` nebo `/crew/…`. Postup nové plavby: `docs/voyages-howto.md`.
- **Repozitář je veřejný:** žádná jména posádky, telefony, platby, smlouvy, `.docx`.
- **Obrázky:** **Add file → Upload files** do `assets/img/`, WebP, šířka 1600 px (a 800 px pro telefon). Fotky s lidmi jen se souhlasem.
- **Nikdy:** psát přímo do `main`, mazat `dev`, „Squash“ nebo „Rebase“ merge.

## 6. Když se `dev` a `main` přesto rozejdou

Stane se jen výjimečně (např. dva pull requesty zároveň). Poznáte to podle varování v Actions → *Site upkeep* → *Move dev forward to main*, nebo na stránce větve `dev` („X commits behind main“).
Řešení: **Pull requests → New pull request → base: `dev` ← compare: `main`** → Create → Merge. Tím se `dev` srovná s `main`.

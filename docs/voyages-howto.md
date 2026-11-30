# Plavby: jak přidat novou plavbu (ručně, bez programování)

Plavba má tři části. Trasa a termín se zadávají **jen jednou**, ve správě plaveb.

| Kde | Co | Kdo to čte |
|---|---|---|
| Správa plaveb `/tracking/admin` | **fakta**: název, termín, loď, zařízení, trasa (GPX), zastávky v pořadí plavby, počasí, odkaz na stránku plavby | hero (název, zastávky · loď), informační box, mapa, karta v přehledu, sledování |
| `voyages/<plavba>.html` + `cs/voyages/<plavba>.html` | **příběh**: cíle, co vás čeká, etapy, očekávané podmínky, posádka, vzdálenost, stav (posádka kompletní / hledám posádku) | veřejnost |
| karta v `voyages.html` + `cs/voyages.html` | odkaz, jedna věta, stav (název, měsíc a loď doplní správa) | přehled plaveb; po skončení se karta sama přesune do „Proběhlé plavby“ |

## Postup

1. **Správa plaveb** → *Nová plavba*: název, začátek a konec, zařízení, GPX z OpenSeaMap, kliknutím do mapy klíčová města (start, mezicíle, cíl). Uložit. Ze seznamu zkopírujte odkaz; adresa plavby je část za `/tracking/`.
2. **Stránka plavby**: zkopírujte `docs/voyage-template.html` do `voyages/<adresa>.html` a `cs/voyages/<adresa>.html`. Návod je na začátku šablony (komentář). Adresu stránky volte krátkou, např. `france-to-france-2027`.
3. **Karta v přehledu**: v `voyages.html` a `cs/voyages.html` zkopírujte existující kartu a upravte ji.
4. Ve správě u plavby vyplňte **Stránka plavby**: `/voyages/<adresa>`. Sledování pak ukáže odkaz „O plavbě“.
5. Commit na `dev`, zkontrolovat náhled, pak nasazení.

Během plavby se tlačítko „Sledovat živě“ na stránce i na kartě ukáže samo (podle termínu ve správě).

## Stav plavby

- **Posádka kompletní**: tlačítko „Na čekací listinu“ (formulář Tally *waitlist*).
- **Hledám posádku**: „Přihlásit se“ + „Cena na dotaz“ (formulář Tally *enquiry*). Varianta je v šabloně.
- ID formulářů jsou na jednom místě: `assets/js/voyage.js` (FORMS).

## Stránka pro posádku

Neveřejná stránka (bez menu, bez indexace), např. `cs/voyages/baltic-seal-2027-posadka-a9810f.html`:
odkazy na Google Drive (Crew Brief, Passage Plan), Crew List, sledování, harmonogram.
**Repozitář je veřejný**: adresa stránky v něm je vidět, takže na ni nepatří platby, čísla účtů, telefony ani jména.
Skutečnou ochranu dělá Google Drive (sdílet jen s e-maily posádky). Dokumenty (.docx) do repozitáře nikdy neukládat.

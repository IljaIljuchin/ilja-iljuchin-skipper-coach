# Tally: two voyage forms (EN + CZ)

Until these exist, the voyage pages use the programme enquiry form (QoVzPl / 6DNWao).

## Prompt for Claude (Claude Code with a browser, or Claude in Chrome, logged in to Tally)

> In my Tally workspace (request@iljuchin.com), create four forms by duplicating the style of my existing
> "Programme enquiry" form. Each form has a hidden field `voyage` (filled from the URL), and the
> enquiry forms also a hidden field `ask` (values `join` or `price`). After submit, redirect to
> https://www.iljuchin.com/thanks-enquiry (EN) or https://www.iljuchin.com/cs/thanks-enquiry (CZ).
> Respondent notifications off, owner notification on. Link the privacy notice
> (https://www.iljuchin.com/privacy or /cs/privacy) above the submit button.
>
> 1. **Voyage waiting list (EN)** – Name*, E-mail*, Sailing experience (short text: miles, courses, roles)*,
>    Which kind of voyages interest you (checkboxes: offshore passage, coastal week, training voyage),
>    Message.
> 2. **Plavby – čekací listina (CZ)** – the same in Czech: Jméno*, E-mail*, Jachtařské zkušenosti*,
>    O jaké plavby máte zájem (offshore přeplavba, týden u pobřeží, výcviková plavba), Zpráva.
> 3. **Voyage enquiry (EN)** – I would like to (radio: know the price / join the crew; preselect from
>    `ask`)*, Name*, E-mail*, Phone, Number of people*, Sailing experience*, Message.
> 4. **Poptávka plavby (CZ)** – the same in Czech: Chci (zjistit cenu / přihlásit se), Jméno*, E-mail*,
>    Telefon, Počet osob*, Jachtařské zkušenosti*, Zpráva.
>
> Then, in the repository ~/Developer/ilja-iljuchin-skipper-coach on branch `dev`:
> put the four form IDs into `assets/js/voyage.js` (FORMS: waitlist en/cs, enquiry en/cs), replace the
> fallback IDs QoVzPl / 6DNWao in the `href` of every `a[data-form]` in `voyages/`, `cs/voyages/` and
> `docs/voyage-templates/*.html` and `docs/voyages-howto.md`, add the forms to the Forms line in CLAUDE.md, commit and push to `dev`.
> Do not touch other Tally links (CV request, programme enquiry).

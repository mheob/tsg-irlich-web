# Single pages

Read this when you change the search, partner, volunteer, venue or values page, or volunteer positions. It belongs to [`apps/studio/AGENTS.md`](../../../apps/studio/AGENTS.md).

## Search page

`searchPage` is the singleton behind `/suche` (`schemas/single-pages/search-page.ts`), with the fixed slug `suche`. It holds the texts of the website search, not its content: what is searched comes from the other documents. Besides the hero (title, subtitle, hero image) and `meta`, its "Inhalte" are four groups:

- **Suchbereich.** The section header of the page and the required "Platzhalter im Suchfeld" (at most 60 characters). The field of the search page and the input of the panel in the navigation both show it; the web app reads it in the root layout, so a change reaches every page.
- **Keine Treffer.** A required heading, a short text and at most six links (`navigationLink`) that the page shows when a term finds nothing.
- **Häufig gesucht.** The heading (initially „Häufig gesucht“) and two tag lists: "Immer anzeigen" pins terms, "Nie anzeigen" blocks them. Until the list is also fed by real searches, which is a follow-up, only the pinned terms appear, at most eight, and a blocked term is left out even when it is pinned. The panel shows the list while its input holds no usable term (empty, or fewer than two letters or digits); a usable term without hits gets „Keine Treffer …“ and a link to the search page there. The page shows it without a usable term and when a term finds nothing.
- **Ansprechpartner.** The contact persons section below the search.

It has no `mainDocuments` route and no `locations` entry in `plugins/presentation.ts`, on purpose. The website reads it as published, like every part of the search, also while draft mode is on, so a preview would show nothing of an edit. The singleton is in `schemas/single-pages/index.ts`, and the web app's revalidation route handles it (`searchPage` revalidates the whole layout). Both live webhook filters list the type (`docs/SANITY_WEBHOOK_SETUP.md`).

## Partner page

`partnerPage` is the singleton behind `/verein/partner` („Sponsoren & Partner“, `schemas/single-pages/partner-page/`), with the fixed slug `partner`. It sits under „Verein“ next to the TSG-Echo overview and is an internal link target, so menus can link it. Besides the hero (title, subtitle, hero image) and `meta`, it holds every visible text of the page:

- **Inhalte** with four sub tabs: „Gründe“ (`reasons`), „Unterstützung“ (`ways`, plus `ideaText` and `ideaCta`), „Partner“ (`ownLogoText`, the text of the last tile) and „Ansprechpartner“. Each of the first three has the default section header.
- **Anfragen**: the address (initially `partner@tsg-irlich.de`) and the subject (initially „Sponsoring bei der TSG Irlich“) of the two inquiry links, the button below the cards of `ways` (`ideaCta`) and the own-logo tile. The cards of `ways` have no button of their own; the club dropped them after the first review.
- The cards pick their `icon` from `PAGE_ICONS` in `@tsgi-web/shared/page-icons` (kebab-case Lucide names, which `PageIcon` in the web app maps to components; the volunteer page shares the list). Their input (`PageIconInput`, `components/page-icon-input.tsx`) shows the chosen icon next to the select, drawn with the same Lucide icons through `react-icons/lu`; a value of the list without an entry there fails the type check. `reasons` and `ways` warn, never fail, when they do not hold exactly four cards, because the grid is built for four.
- `scripts/create-partner-page.ts` creates the start content (the texts of the prototype, the hero image of `aboutUs`, the PR team as contact persons) as the draft `drafts.partnerPage`: `pnpm --filter studio exec sanity exec scripts/create-partner-page.ts --with-user-token -- --dataset <dataset>`. It never publishes and never overwrites: when the draft or the published page exists, it prints so and writes nothing.

It has no `mainDocuments` route and no `locations` entry in `plugins/presentation.ts`, on purpose, like the search page. Both live revalidation webhooks must list `partnerPage` in their type filter, or the page keeps its old state after a publish (`docs/SANITY_WEBHOOK_SETUP.md`).

## Volunteer page

`volunteerPage` is the singleton behind `/verein/ehrenamt` („Ehrenamt“, `schemas/single-pages/volunteer-page/`, WEB-190), with the fixed slug `ehrenamt`. It sits under „Verein“ after the partner page and is an internal link target. Besides the hero and `meta` it holds every visible text of the page:

- **Inhalte** with five sub tabs, each with the default section header: „Gründe“ (`reasons`, cards with icon, plus the button `cta` that jumps to the open positions), „Stimmen“ (`testimonials`, references to `testimonial` documents; without one the section is left out), „Bereiche“ (`areas`, each with an image, an icon and example tasks), „Aktuell gesucht“ (`steps`, the headings of the three lists, the button `cta` of a position and the card for own ideas `otherTitle` / `otherText`) and „Ansprechpartner“.
- **Anfragen**: the address (initially `info@tsg-irlich.de`) and the subject (initially „Ehrenamt bei der TSG Irlich“). A position's button appends its title to the subject.
- The cards pick their `icon` from `PAGE_ICONS`, like the partner page. `reasons` warns at another number than six, `steps` at another number than three; the areas take any number.
- The open positions are documents of their own, see [Volunteer positions](#volunteer-positions).
- `scripts/create-volunteer-page.ts` creates the start content (the texts of the prototype, the hero image of `aboutUs`, the card images of the groups `1-mannschaft` and `a-jugend`, the fallback and the first vision image of the site settings for the areas, the board as contact persons, no voices) as the draft `drafts.volunteerPage`: `pnpm --filter studio exec sanity exec scripts/create-volunteer-page.ts --with-user-token -- --dataset <dataset>`. Like the partner script it never publishes and never overwrites. `--with-placeholder-positions` also writes the four positions of the prototype as drafts (`drafts.volunteer-position-placeholder-<n>`, with `createIfNotExists`) for `development`, the e2e fixtures and screenshots; with `--dataset production` the script refuses it before writing anything.

It has no `mainDocuments` route and no `locations` entry in `plugins/presentation.ts`, on purpose, like the partner page. Both live revalidation webhooks must list `volunteerPage` and `volunteer.position` in their type filter (`docs/SANITY_WEBHOOK_SETUP.md`).

## Volunteer positions

`volunteer.position` („Offene Aufgabe“, `schemas/documents/volunteer.position.ts`, WEB-190) is one open position of the volunteer page `/verein/ehrenamt`: title, area (a short label such as „Fußball“, free text because not every area is a department), effort, teaser and the three lists „Deine Aufgaben“, „Das bringst du mit“ and „Das bieten wir“. A small document, so it has no tabs.

- Every published position appears on the page, the newest first (`_createdAt`, two of the same second by their id, so the one that starts open stays the same). The volunteer page does not list them, so a new one needs nothing but publishing.
- Withdrawing a position means „Veröffentlichung zurücknehmen“: the document stays as a draft and can go live again later. Deleting it works as well.
- Desk: „Verein“ → „Inhalte“ → „Offene Aufgaben“ (`getGroupVolunteer` in `structure/index.ts`), newest first; the type is kept out of the default list.

## Venue page

`venuePage` is the singleton behind `/verein/sportstaetten` („Sportstätten“, `schemas/single-pages/venue-page/`, WEB-149), with the fixed slug `sportstaetten`. It sits under „Verein“ after the volunteer page and is an internal link target. Besides the hero and `meta` it holds:

- **Inhalte** with four sub tabs: „Heimat“ (the default section header, `venues`, exactly two references to the home venues, and the optional `turfBox` with title, text and link text), „Statistiken“ (the shared `statsField`, the same three to four numbers the club page has), „Weitere Sportanlagen“ (only the section header) and „Ansprechpartner“.
- `venues` errors for any other number than two and for the same venue twice. The first one stands with its image on the left and carries the turf box. Every other venue appears below on its own, as a hall or a field; nothing lists them.
- `turfBox.linkText` is required once the box has a title or a text, because the website shows the box then. An empty box is left out.
- **Anfragen**: the address (initially `info@tsg-irlich.de`) and the subject (initially „Frage zu den Sportstätten der TSG Irlich“) of the turf box's link.
- The equipment and the opening hours of a venue live on the venue, see [Venues](content-types.md#venues).

- `scripts/create-venue-page.ts` creates the start content (the texts of the prototype, the image of the Pappelstadion as hero image, the two home venues, the four numbers as the dataset stands today and the board as contact persons) as the draft `drafts.venuePage`: `pnpm --filter studio exec sanity exec scripts/create-venue-page.ts --with-user-token -- --dataset <dataset>`. Like the partner script it never publishes and never overwrites, and it writes no venue: equipment, opening hours and the type „Vereinsheim“ are set by the editors. It stops with an error when Pappelstadion or Pappelstübchen is not published in the dataset, since the draft references both.

It has no `mainDocuments` route and no `locations` entry in `plugins/presentation.ts`, on purpose, like the partner page. Both live revalidation webhooks must list `venuePage` in their type filter (`docs/SANITY_WEBHOOK_SETUP.md`).

## Values page

`valuesPage` is the singleton behind `/verein/werte` („Unsere Werte“, `schemas/single-pages/values-page/`, WEB-150), with the fixed slug `werte`: the club's mission statement. No menu lists it; the vision sections of the home page and the club page link it by its fixed path (`VALUES_PAGE_PATH` in the web app), so the studio sets no link for it. It sits under „Verein“ before the TSG-Echo overview and is an internal link target. Besides the hero and `meta` it holds:

- **Inhalte** with three sub tabs: „Wer wir sind“ (`aboutSection`: the default section header with a plain-text intro, an optional `image` beside it from the desktop on, and `facts`, tiles of `value` and `label`, warning at another number than four), „Werte“ (`valuesSection`: the heading of the table of contents `tocTitle`, initially „Inhalt“, and `values`, at least one) and „Mach mit“ (`joinSection`: title, text and at most two `navigationLink` buttons, a warning at a third). The section of the club page is named `introSection`; this one is `aboutSection` on purpose, because the site search matches the plain-text intro by its path, and the club page's intro of the same path is portable text.
- A value (`clubValue`) has a title, an `icon` of `PAGE_ICONS`, an optional core statement `teaser`, its `text` (`simpleBlockContent`), an optional `quote` the page shows large after the value, and optional `highlights`, terms shown as tiles below the text (a warning at another number than four). The website numbers the values itself and builds their anchors from the titles (`#wert-vielfalt`).
- The long vision used to live on the club page, which opened it in a dialog. `scripts/create-values-page.ts` takes it over as the start content: `pnpm --filter studio exec sanity exec scripts/create-values-page.ts --with-user-token -- --dataset <dataset>` splits it at its h3 headings into the intro and the values, adds icons, core statements, the quote after „Vielfalt“, the four highlights of „Gesellschaftliche Verantwortung“ and the four facts of the intro (with today's 14 departments, which the script also writes into the intro instead of the long vision's outdated 18), the hero image and the first intro image of the club page, and the closing buttons to the membership and the volunteer page, each only when that page is published (the draft may not reference an unpublished one). It writes the draft `drafts.valuesPage`, never publishes and never overwrites, and stops with an error when the club page has no long vision left. Run it before the migration `about-us-drop-long-vision` (see [Content migrations](migrations.md#content-migrations)).
- The club page's vision section keeps only its button text. Its field is still called `ctaLongVision`, since a rename would need a migration in lockstep with the release; its title says „Button-Text“.

It has no `mainDocuments` route and no `locations` entry in `plugins/presentation.ts`, on purpose, like the partner page. Both live revalidation webhooks must list `valuesPage` in their type filter (`docs/SANITY_WEBHOOK_SETUP.md`).

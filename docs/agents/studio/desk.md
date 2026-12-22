# Desk, menu and preview

Read this when you change the desk structure, the main menu or the presentation tool. It belongs to [`apps/studio/AGENTS.md`](../../../apps/studio/AGENTS.md).

## Desk

The desk follows the areas of the website, so the editors find a page where it sits on the website and see which page lies below which. `PAGE_LAYOUT` in `structure/pages.ts` holds the upper block in the order of the website, and `getPageListItems` in `structure/sections.ts` builds it:

- **Startseite**, **Mitgliedschaft**, **Kontakt** and **Suche** stand on their own.
- **Verein** (`/verein`), **News** (`/news`) and **Angebot** (`/angebot`) each open their main page, then the pages below it after the divider „Unterseiten“, then the documents those pages show after the divider „Inhalte“: the TSG-Echo issues, the news articles and categories, the departments, groups and questions. The club area lists the values page („Unsere Werte“), the TSG-Echo overview, the partner page („Sponsoren & Partner“), the volunteer page („Ehrenamt“) and the venue page („Sportstätten“) below „Unterseiten“, and the TSG-Echo issues, the open volunteer positions („Offene Aufgaben“, newest first) and the venues („Sportstätten“, by title) below „Inhalte“.
- **Rechtliches** holds imprint, privacy and accessibility side by side, without a main page.

Below a divider follow the documents several areas share (FAQ, forms, persons, sponsors, testimonials), sorted by title, and below another the settings. A single page that `PAGE_LAYOUT` does not place still shows up, under „Weitere Seiten“ at the end of the upper block, so a new page cannot go missing from the desk.

`SINGLE_PAGES` (same file) gives every single page its address on the website and, for a sub page, the page it sits under. `SinglePageInput` (`components/single-page-input.tsx`), which the singleton plugin registers as `form.components.input`, puts that above the form of the page: „Adresse auf der Website: /verein/echo · Unterseite von „Über uns““. It wraps every input of the studio but only acts on the root of a single page. Four pages hold what every page of one kind shares rather than a page of their own: „Alle Kategorieseiten“ (`newsOverviewCategory`), „Alle Artikelseiten“ (`news-article-page`), „Alle Abteilungsseiten“ (`groupsPage`) and „Alle Gruppenseiten“ (`singleGroupPage`). Their address has a part in brackets (`/news/[kategorie]/[artikel]`), and their `note` says that an edit applies to every page of the kind and where a single article, category, department or group is edited instead. The names avoid „Vorlage“, which the studio already uses for the templates behind „Neu“.

## Main menu

`site-settings.mainNavigation` holds two kinds of first-level entries, which "Hinzufügen" offers by name (WEB-371):

- `mainNavigationLink` ("Link"): a title and a target, a page or an external URL, with no children.
- `mainNavigationMenu` ("Menü"): a title, at least one child (`navigationLink`, with an optional sub-text for the desktop dropdown) and "Zweispaltig". A menu has no target of its own; the page belongs into it as a child.

The migration `main-navigation-menus` turned the earlier `mainNavigationItem` entries into these. An entry with children became a menu, and its former target became the first child, titled like the old "Übersicht" link. It is idempotent and runs like every migration here, `development` first.

## Preview (presentation tool)

`plugins/presentation.ts` renders the website in an iframe next to the editor. It calls `/api/draft-mode/enable` on the frontend, so the frontend origin has to be a CORS origin of the Sanity project **with credentials allowed**. The previewed site comes from `SANITY_STUDIO_PREVIEW_URL` (default `http://localhost:3000`), and `allowOrigins` limits which origins may talk to the studio.

`mainDocuments` maps a URL to the document that is edited when the preview navigates there; `locations` powers the "Verwendet auf" links on a document. The `select` of `defineLocations` only understands plain field paths — a dereference such as `categories[0]->slug.current` makes the Content Lake reject the preview query — so the locations are resolved through `documentStore.listenQuery` with a GROQ query that projects the location state itself.

The group route (`/angebot/:group/:singleGroup`) comes before the department route (`/angebot/:group`), and both before the news routes. `LOCATION_QUERIES` has an entry for `department` (its page and `/angebot`), `group` (its page and the page of its department), `faq` (the pages of the departments whose `faqs` list it), `news.article` and `news.category`. A document without a slug, or a group without a department slug, shows no location of its own; a FAQ skips a department without a slug.

The order of the plugins in `plugins/index.ts` is the order of the studio's top navigation (Structure, Media, Presentation, Vision in development, then the built-in Releases).

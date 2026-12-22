# Page layout, navigation and accessibility

Read this when you change error or not-found pages, page or hero images, the main navigation, keyboard or screen reader behaviour, or fonts. It belongs to [`apps/web/AGENTS.md`](../../../apps/web/AGENTS.md).

## Error and not-found pages

Three files answer when a page cannot be shown (WEB-422). All three render `StatusMessage` (`src/components/section/status-message.tsx`): a code above the title, the title as the page's only `h1`, a sentence and what the visitor can do next. None of them has a hero, so the section clears the fixed navigation itself.

- `not-found.tsx` answers every address no route matches and every `notFound()` with status 404. It sets its own `metadata` (title "Seite nicht gefunden", a description of its own) instead of inheriting the home page's; `getPageMetadata` does not fit, since the page has no canonical path, and Next.js adds `noindex` to a 404 itself. It offers a plain GET form to `/suche` (`q`), which works without JavaScript, and links to Angebot, News and Kontakt. The e2e suite checks both, and the axe sweep scans it.
- `error.tsx` replaces a page whose rendering failed, inside the root layout, so navigation and footer stay. „Erneut versuchen“ calls `retry()`, which Next.js 16.3 made stable: it fetches and renders the segment again, where `reset()` would only render it again. A server error reaches the client without its message in production, only with its `digest`.
- `global-error.tsx` replaces the root layout when the layout itself fails. It renders its own `<html lang="de">` and `<body>`, imports `globals.css` and the fonts itself and reads no data, since what the layout fetches may be what failed. A client component cannot export `metadata`, so it sets the title with React's `<title>`, and its contact link is a plain anchor that loads the page from scratch.
- Both error boundaries are client components, as Next.js requires, and only log the error with `console.error`; there is no error service.

## Page images

Every content image comes from Sanity (WEB-389); the app ships no content image of its own. Only the icons and the club logo stay files: the ones in `public/` and `favicon.ico`, `apple-icon.png` and `icon.svg` in `src/app`.

- The hero of a single page reads `heroImage` from its document through `getPageHeroImage` (`src/utils/hero-image.ts`). The URL is uncropped (`urlForImageMax`, 3840 px wide) and `object-cover` crops in the browser, as it did for the static files. `getObjectPosition` turns the hotspot into `object-position`, measured inside the crop rectangle. The department and group heroes keep `getHeroImage`, which crops to 1920 × 600 on the server and takes the fallback image of the site settings as its last candidate. The home hero is a cut-out with `object-contain object-bottom` and ignores the hotspot.
- The feedback page has no document of its own and shows the hero of `contact` (`contactHeroImageQuery`). The TSG-Echo pages (archive and issues) show the `heroImage` of `echoOverview` (`echoOverviewHeroImageQuery`) and the news categories the one of `newsOverviewCategory` (`newsOverviewCategoryHeroImageQuery`); both fields are optional, and while one is empty the pages show the hero of `aboutUs` (`aboutUsHeroImageQuery`) and of `newsOverview` (`newsOverviewHeroImageQuery`) as before. `pickImageWithFile` (`src/utils/hero-image.ts`) takes the first image that has a file, so an image the editors emptied does not hide the fallback (WEB-454).
- `siteImagesQuery` serves the three vision images (home and club page), the three images next to the contact form (home and contact page) and the fallback image of the offer cards and heroes. `resolveSectionImages` (`src/utils/section-images.ts`) keeps every image at its position, so a missing one leaves its place empty.
- An image without a file never breaks a page; the component leaves it out. The one exception is a person's portrait: `Portrait` (`src/components/ui/portrait.tsx`) shows the initials in its place. It is a server component, so the circle has its final size from the first paint, and the author box, the wide article preview and the contact persons all go through it.
- Every page with a hero image except home hands it to `getPageMetadata` as `image`, so it becomes the preview image when `meta.openGraphImage` is empty.
- Sanity delivers every image as WebP (`fm=webp`), whatever was uploaded (WEB-411). The optimizer re-encodes it to AVIF or WebP anyway, but it fetches the source first, and the home hero's PNG source shrinks from 2.8 MB to about 386 KB. Open graph and JSON-LD images go through `urlForSharedImage` instead, which crops the same way but asks for JPEG: other services read them, and not every one of them reads WebP.
- A hero is the largest contentful paint of its page, so `Hero` and the home hero load their image with `loading="eager"` and `fetchPriority="high"`. Next.js 16 recommends that pair over `preload`, which neither sets `fetchpriority` nor suits an image whose role depends on the viewport. Every other image loads lazily: an image that is `hidden` on a phone (the club intro, the circles next to the contact form) must not be preloaded, or the phone downloads it anyway, and `Gallery` gives its first image priority only when the caller sets `isAboveTheFold`.
- An image with `fill` needs `sizes`, or its `srcset` is chosen for `100vw` and a card a third of the screen wide downloads a full-width file. Write the breakpoints in `rem` as Tailwind does (`(min-width: 48rem) 50vw, 100vw`), and request a Sanity source at least as wide as the widest candidate on a sharp screen: the optimizer never scales up.

## Main navigation

`site-settings.mainNavigation` holds two kinds of first-level entries (WEB-371):

- a `mainNavigationLink` (title, `linkType`, a page `link` or an external `href`), and
- a `mainNavigationMenu` (title, `children` of type `navigationLink` with an optional `description`, and `hasTwoColumns`).

`mainNavigationQuery` reads them with their `_type`. `src/components/with-logic/navigation/` renders them:

- `getNavigationEntries` (`navigation-entries.ts`) is the only place that resolves hrefs and the active state.
  - A menu becomes a group of exactly its children. There is no automatic "Übersicht" entry; the page belongs into the menu as a child.
  - A menu none of whose children resolves is dropped. Every other type becomes a link, including a `mainNavigationItem` from before the migration.
  - Inside a group only the link with the longest matching href is active. A missing `linkType` counts as internal.
- `desktop-navigation.tsx` builds the bar on Base UI's `NavigationMenu` (`src/components/ui/navigation-menu.tsx`). A panel shows each link's sub-text under its title and lays the links out in two columns when `hasTwoColumns` is set. `NavigationAnchor` names such a link by its title (`aria-labelledby`) and describes it by the sub-text (`aria-describedby`), so tests keep finding it by its title. The mobile menu shows neither. Base UI renders the root as `<nav>`, so it gets `render={<div />}` inside the shell's landmark. The panel is portalled to the end of `<body>`, which puts its links outside the landmark: tests look for them on page level.
- The bar holds the open group itself. Base UI only closes a panel when the focus leaves the whole menu, so the bar closes it when another item of the bar takes the focus, and below the `lg` breakpoint. The panels are positioned `fixed`, since the header is fixed.
- `mobile-navigation.tsx` expands groups on Base UI's `Collapsible`. Their panels are `keepMounted`, so the pages behind them are in the server-rendered HTML while a collapsed panel stays `hidden`.
- `navigation.tsx` renders the fixed bar as a `<header>`, the page's banner landmark, around `<nav aria-label="Hauptnavigation">`, which holds the logo and both menus (WEB-419). The logo link is named after its target, „TSG Irlich – zur Startseite“, not after the image.

## Keyboard and screen readers

- `SkipLink` (`src/components/ui/skip-link.tsx`) is the first child of `<body>` in the root layout, ahead of the navigation, and leads to `<main id="main" tabIndex={-1}>`. `tabIndex` makes following the link move the focus onto `<main>`, so the next Tab starts in the content. The link is `not-focus:sr-only`: the visible classes apply only while it has the focus, where it sits above the fixed bar (`z-60`).
- A news card (`news-article-preview.tsx`, `news-article-preview-wide.tsx`) has a single link to its article: the title, whose `::after` stretches over the whole `relative` card (`ARTICLE_LINK_CLASS_NAME` in `news-article-link.ts`), with the focus ring drawn on that overlay. The image is no link of its own, so the card is one tab stop named by the title, and the image keeps its alt text. The category links sit above the overlay with `relative z-10`. The search page's `SearchHitCard` uses the same pattern.
- Small text links get a target of at least 24 × 24 px (WCAG 2.2, 2.5.8) without moving anything: the footer links are `inline-block`, which makes them as tall as the 24 px line, and the category links of the wide card trade `py-0.5` for `-my-0.5`. The badges are tall enough on their own.
- The anchor link next to a heading in rich text shows on hover and on keyboard focus (`focus-visible:opacity-100`).
- `PortableText` drops the bold mark from every heading before it renders. Many articles of the old site marked their headings bold as well, which wrapped the whole heading in a `<strong>`.

## Fonts

Inter, Oswald and Bebas Neue live in `src/app/_assets/fonts/<font>/`, each with its OFL license, and are declared with `next/font/local` in `src/app/_assets/fonts/fonts.ts`. The root layout and `global-error.tsx` both import it, because the error page replaces the layout and would otherwise fall back to the system fonts. They used to come through `next/font/google`, which fetches them from Google on every build without a warm Turbopack cache. Google sometimes answers with `/l/font?kit=…&skey=…` URLs, and Turbopack then fails the build with "next/font/google queries have exactly one entry" ([vercel/next.js#99114](https://github.com/vercel/next.js/issues/99114)). The first deployment of a branch takes over Production's build cache, which Turbopack cannot reuse across Next.js versions, so it hit exactly those builds.

- The files are the `latin` and `latin-ext` subsets Google serves, byte for byte, so the glyphs match what the site showed before.
- The faces copy Google's CSS. Each variable file is declared once per weight (400, 700), so `font-medium` still renders at 400 and `font-semibold` at 700. Every subset carries Google's `unicode-range`, so only `latin` is preloaded and `latin-ext` is downloaded only by a page that contains one of its characters (ł, č, ő, …).
- `next/font/local` declares the `latin` faces. The `latin-ext` faces sit in `src/app/_assets/fonts/latin-ext.css`, which `fonts.ts` imports, and join the same families by name. `next/font/local` names a family after the variable it is assigned to (`inter`, `oswald`, `bebasNeue`), so renaming a variable means renaming the family in that file too.
- The html element resolves the literal stacks in `globals.css` (`Inter, …`, `Oswald, …`), not the `next/font` variables on `<body>`. CSS matches family names case-insensitively, which is why `Inter` still finds the `inter` faces.
- The fallback metrics are computed from the files now rather than taken from Google's metadata, which moves `size-adjust` by under one percent (Inter 107.89 % instead of 107.12 %). That only shows in the instant before the font swaps in.
- A new weight or subset means downloading the file from the URL in Google's CSS (`https://fonts.googleapis.com/css2?family=…` with a current Chrome user agent), dropping it next to the others and adding the face.

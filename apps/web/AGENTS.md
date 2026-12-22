<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# apps/web

The public website (Next.js App Router, Tailwind CSS, Shadcn-style components on Base UI, Sanity as CMS). The monorepo-wide conventions live in the repository root `AGENTS.md` — this file only adds what is specific to this app.

## Commands

```bash
pnpm run dev             # dev server on http://localhost:3000
pnpm run build           # production build
pnpm run lint            # oxlint (use lint:fix to autofix)
pnpm run typecheck       # tsc --noEmit
pnpm run typegen:routes  # regenerate the typed routes after adding or moving a route
pnpm run typegen:sanity  # regenerate src/types/sanity.types.generated.ts from the studio schema
pnpm run test:e2e        # Playwright end-to-end suite (mocked)
pnpm run test:e2e:ui     # the same suite in Playwright's UI mode
pnpm run test:e2e:visual # only the visual regression specs (skipped outside Linux)
pnpm run test:e2e:visual:update  # regenerate the screenshot baselines in the Playwright container
pnpm run e2e:record      # refresh the recorded Sanity fixtures from the real dataset
pnpm run test:lighthouse # Lighthouse CI against LHCI_BASE_URL (a deployed preview in CI)
```

## Directory map

| Path | Contains |
| --- | --- |
| `src/app` | routes, colocated `_sections`, `_shared` and `_assets` folders |
| `src/actions` | server actions (`'use server'`) |
| `src/components/layout` | header, footer and other page chrome |
| `src/components/section` | full page sections that are reused across routes |
| `src/components/ui` | Shadcn-style wrappers around Base UI (CVA variants in `variants.ts`) |
| `src/components/with-logic` | components that own state, hooks or browser APIs |
| `src/lib/sanity` | client, live/preview bindings, GROQ queries, image helpers |
| `src/lib/redirects` | the redirects of the old WordPress addresses, read by `next.config.ts` |
| `src/lib/search` | the site search: input rules, the merge into pages, snippets, the `searchSite` seam |
| `src/lib/validations` | Zod schemas shared by forms and server actions |
| `src/types` | hand-written types plus the generated Sanity types |

## Internal links

A slug in Sanity only holds the **last** segment of the URL, so no link can be built from the slug alone: news articles live below their category, groups below the department they reference, departments below the offer page (`/angebot`) and the home page at the root. A group takes its department's slug from the `department` field, so `getInternalHref` resolves `echoOverview` to `/verein/echo`, `partnerPage` to `/verein/partner`, `volunteerPage` to `/verein/ehrenamt`, `venuePage` to `/verein/sportstaetten` and `valuesPage` to `/verein/werte` (their slugs are fixed, the pages live below the club page) and needs `{ _type: 'group', department, slug }` for a group (a group without a department slug has no page and resolves to `undefined`) and `{ _type: 'department', slug }` for a department. `getInternalHref` in `src/utils/links.ts` is the single place that knows those rules — never assemble a path from a slug by hand, and never render a link when it returns `undefined`.

The GROQ side lives in `src/lib/sanity/queries/index.ts`:

- `internalLinkTarget` projects everything the resolver needs (`_type`, `slug`, the category of an article and the `department->slug.current` of a group) and is used wherever a page reference is queried as a field: the `internalLink` of the imprint contact form, and the `link` of every `mainNavigationLink` and `navigationLink` in the main navigation.
- `blockContent` does the same for the `internalLink` **marks** of a portable text field and has to be applied to every `blockContent` that is rendered, including nested ones (`grid.items[]`, `imageCard.description`).

The resolved target is added as `target` next to the untouched `link` reference, and empty arrays are coalesced, so that the query result still matches the generated schema types.

## Environment variables

Read them through `env('KEY')` from `@/lib/env` — never `process.env` directly. The helper validates a single variable lazily with Zod and caches it. A new variable has to be added to the schema in `src/lib/env.ts`, to `globalEnv` (or the matching task) in the root `turbo.json`, and to the list in `docs/agents/environment.md`.

Keep `@/lib/env` out of client components, also indirectly. Zod and the whole schema come with it, and a client component in the root layout puts them into the JavaScript of every page: the footer's Google Maps dialog did that through `src/utils/url.ts` until WEB-412, which is why `printGoogleMapsLink` lives in `src/utils/google-maps.ts`. The Sanity image builder (`src/lib/sanity/utils.ts`) is built from `projectId` and `dataset` of `src/lib/sanity/api.ts` instead of the client for the same reason.

## Gotchas

- No `try`/`catch`/`finally` in components or hooks — the React Compiler bails out on `finally`. Await with `settle()` from `@tsgi-web/shared` and branch on `outcome.ok`.
- Type route params with the generated `PageProps<'/news/[category]'>` helper and run `pnpm run typegen:routes` after adding a route.
- Sanity images go through `urlForImage` from `@/lib/sanity/utils` into `next/image`; new image hosts need an entry in `next.config.ts`.
- Server components are the default. Add `'use client'` only in `src/components/with-logic` or colocated `_sections`, and keep the client boundary as small as possible.
- Every page carries exactly one `h1`, and no heading skips a level. `Hero` renders its title as the `h1`; a page whose content holds the `h1` itself (a group, an article) passes `isTitleHeading={false}`, and the title keeps its look as a `div`. A section opens with an `h2` (`SectionHeader`'s default `level`), the cards inside it use `h3`. A label that heads nothing, such as a counter's, is a `<p>`.

## Where the details live

Before you change one of these areas, read its file.

- Read [`docs/agents/web/content.md`](../../docs/agents/web/content.md) when you fetch content from Sanity, add a query, change revalidation or caching, or touch draft mode.
- Read [`docs/agents/web/seo.md`](../../docs/agents/web/seo.md) when you change page metadata, structured data, `robots.ts`, `llms.txt`, the sitemap or redirects.
- Read [`docs/agents/web/layout.md`](../../docs/agents/web/layout.md) when you change error or not-found pages, page or hero images, the main navigation, keyboard or screen reader behaviour, or fonts.
- Read [`docs/agents/web/echo.md`](../../docs/agents/web/echo.md) when you touch the TSG-Echo render route, its pages or the flipbook.
- Read [`docs/agents/web/search.md`](../../docs/agents/web/search.md) when you touch the site search, `/suche` or the search panel.
- Read [`docs/agents/web/forms.md`](../../docs/agents/web/forms.md) when you change a form, a server action, the registration forms, bot protection, the team card or the trial request.
- Read [`docs/agents/web/testing.md`](../../docs/agents/web/testing.md) when you write or change tests, fixtures, mocks, the axe baseline or the screenshot baselines.
- Read [`docs/agents/web/lighthouse.md`](../../docs/agents/web/lighthouse.md) when you work on performance, Lighthouse CI or Speed Insights.

# apps/studio

The Sanity Studio for the TSG Irlich website. Content is authored in German, so every `title` and `description` in a schema is German. The monorepo-wide conventions live in the repository root `AGENTS.md` — this file only adds what is specific to this app.

## Commands

```bash
pnpm run dev             # studio on http://localhost:3333
pnpm run build           # production build
pnpm run deploy          # deploy the studio
pnpm run extract-types   # extract the schema for the web app's typegen
pnpm run typecheck       # tsc --noEmit
pnpm run lint            # oxlint (use lint:fix to autofix)
```

After **every** schema change, run from the repository root:

```bash
pnpm run extract-types && pnpm run typegen:sanity
```

The web app's `src/types/sanity.types.generated.ts` is generated from that extract, so skipping it leaves the frontend types lying.

## Directory map

| Path | Contains |
| --- | --- |
| `schemas/documents` | editable document types (`news.article`, `person`, `department`, `group`, …) |
| `scripts` | one-off scripts run through `sanity exec` (the TSG-Echo archive import and text layer, `create-e2e-form.ts`, which seeds the e2e registration form, `create-partner-page.ts`, `create-volunteer-page.ts`, `create-venue-page.ts` and `create-values-page.ts`, which create the start content of the partner, the volunteer, the venue and the values page as a draft; `scripts/shared` holds what several of them use, such as `readDataset` and the ids of the board) |
| `schemas/single-pages` | one-off page documents (home, contact, news overview, …) |
| `schemas/singletons` | global documents such as the site settings |
| `schemas/objects` | reusable objects (links, images, stats, …) |
| `schemas/sections` | the building blocks of the rich content array |
| `shared/fields`, `shared/sections` | field and section definitions reused across schemas |
| `shared/field-groups.ts` | the named field groups used in the editor tabs |
| `plugins` | studio plugins: structure, singletons, assist presets, presentation |
| `structure` | the custom desk structure: the areas of the website (`pages.ts`, `sections.ts`) and the document groups (`index.ts`) |
| `test-utils` | fakes shared by the tests, such as the structure builder |
| `components` | custom input and preview components |
| `utils`, `constants` | helpers (`getFieldWithGroup`, date formatting, slug history, …) |

## Schema conventions

- Always `defineType` / `defineField` / `defineArrayMember`, imported from `sanity`.
- One schema per file, `export default` the definition, and register it in `schemas/index.ts`.
- File names follow the type name: `news.article.ts` for `news.article`.
- Icons come from `react-icons/ri` or `@sanity/icons`.
- Give every document type an icon of its own. The desk lists the single pages by their type icon, so pages sharing one look alike (WEB-427). Where the documents of one type need telling apart, a `preview.media` does it: `getPreviewIcon` in `utils/preview-icon.ts` draws a stored DOSB pictogram or club icon one em in size, like the Remix icons next to it.
- Reuse `shared/fields/*` instead of redeclaring title, slug, meta or content fields, and attach them to a group with `getFieldWithGroup` from `utils/fields.ts`.
- A description with markup (a link, `<kbd>`) goes through `withRichDescription` (`components/rich-field-description.tsx`) into `components.input`, which draws it between the title and the input. Sanity 7 no longer exports `FormField`, and the private path of the studio does not follow semver, so neither is an option (WEB-458).
- Group names come from `shared/field-groups.ts` so the tabs stay consistent across documents. Their titles are German („Allgemein“, „Inhalt“, „Bilder“, „SEO & Teilen“), and a document lists them as Allgemein, Inhalt, its own tabs, SEO & Teilen (WEB-428).
- A document with tabs puts every field into one, leaves no tab empty and has at least two; a small one (up to about six fields, such as author, person or FAQ) has none. A shared field brings its tab along (`group: 'general'`), so a document without tabs strips it with `getFieldWithoutGroup` and one with tabs sets its own with `getFieldWithGroup`. `schemas/groups.test.ts` checks these rules for every document type.

## Adding a document type

1. Create the schema and register it in `schemas/index.ts`.
2. Give it a place in the desk: add a list item in `structure/index.ts` (and keep `isExcludedDefaultListItem` in sync so it does not show up twice).
3. For a single page, register it in `schemas/single-pages/index.ts` instead: that list feeds `schemas/index.ts` and both lists in `plugins/index.ts` (`pageStructure` and `singletonPlugin`). Then give it its address in `SINGLE_PAGES` and its place in `PAGE_LAYOUT` (`structure/pages.ts`, see [Desk](../../docs/agents/studio/desk.md#desk)); `structure/pages.test.ts` fails until it has both. Singleton document actions are additionally restricted through `singletonTypes` in `sanity.config.ts`.
4. If the type is rendered on the website, add a `mainDocuments` route and a `locations` entry in `plugins/presentation.ts`, and a `revalidatePath` entry in the web app's `src/app/api/revalidate/route.ts`.
5. Run `pnpm run extract-types && pnpm run typegen:sanity` from the repository root.

## Testing

A single `vitest.config.ts` (jsdom, `**/*.test.{ts,tsx}`) covers the whole app — no project split like `apps/web`. Beyond the plain utilities (`utils/`), most schema coverage comes from calling `preview.prepare` and a `Rule.custom(...)` predicate as plain functions directly on the exported definition object — schema definitions are plain objects, so no Sanity runtime is needed. A fake `Rule` object (`{ custom: (fn) => fn }`, plus no-op `.required()/.error()` stubs where a field mixes a builder chain with a custom rule) captures a `Rule.custom` predicate without reimplementing chain semantics. A `Rule.required().assetRequired().error(...)` builder chain has no function to extract and call, so where its order matters a test runs the validation against a rule that only records the calls it receives and pins that list (`recordValidationChain` in `schemas/documents/department.test.ts`); it proves the chain is written down, not that Sanity enforces it. `preview.prepare` itself is only worth pinning when it computes something (concatenation, pluralization, a fallback); a verbatim `({ title }) => ({ title })` passthrough or a no-input literal (`() => ({ title: 'Kontakt' })`) is skipped as not worth a test. The tests hand-build the selection object to match `prepare`'s parameter names, so a renamed `select` path (`firstName: 'firstname'`, `media: 'image.assetRef'`) that makes the real Studio feed `prepare` `undefined` passes them. Where a path is easy to get wrong, a separate case asserts `preview.select` itself (`group.test.ts` for the dereferenced department title, `internal-link.test.ts`, and `search.test.ts`, where the studio search weighs a field by its place in `select`) — "we test `prepare`" is still not "we test the preview pipeline".

Some schemas cannot be imported in a test as-is: `schemas/objects/meta.tsx` (and anything else wired to `components/named-image-input.tsx`) transitively imports `sanity-plugin-media`, which throws under Vitest (`react-dropzone`'s CJS/ESM interop breaks), and `NamedImageInput` also reads Studio-only env vars via `@/env` that assert and throw when unset. Stub the component in the test file — `vi.mock(import('@/components/named-image-input'), () => ({ NamedImageInput: (() => null) as unknown as typeof NamedImageInput }))` — rather than setting Studio env vars or touching production code; see `schemas/objects/meta.test.ts`.

`plugins/presentation.test.ts` mocks `@/env` for the same reason (`vi.mock(import('@/env'), () => ({ previewUrl: 'http://localhost:3000' }))`), since `env.ts` throws without the studio variables. `mainDocuments` and `LOCATION_QUERIES` are exported for it only.

## Environment variables

`env.ts` reads the `SANITY_STUDIO_*` variables and fails fast when a required one is missing; `sanity.cli.ts` reads the `SANITY_API_*` variables. Add new studio variables to `env.ts`, to the `studio#build` task in the root `turbo.json`, and to the list in `docs/agents/environment.md`.

## Where the details live

Before you change one of these areas, read its file.

- Read [`docs/agents/studio/desk.md`](../../docs/agents/studio/desk.md) when you change the desk structure, the main menu or the presentation tool.
- Read [`docs/agents/studio/echo.md`](../../docs/agents/studio/echo.md) when you touch TSG-Echo issues, the archive import or the text layer.
- Read [`docs/agents/studio/forms.md`](../../docs/agents/studio/forms.md) when you touch the form builder or submissions.
- Read [`docs/agents/studio/content-types.md`](../../docs/agents/studio/content-types.md) when you change departments, groups, news, venues or page images.
- Read [`docs/agents/studio/pages.md`](../../docs/agents/studio/pages.md) when you change the search, partner, volunteer, venue or values page, or volunteer positions.
- Read [`docs/agents/studio/migrations.md`](../../docs/agents/studio/migrations.md) when you write or run a content migration.

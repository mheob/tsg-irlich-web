# Team Card and Trial Request Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Articles link to their group or department through a card, group pages link to the contact form with the group preselected as receiver.

**Architecture:** Studio gets three optional text blocks (`news-article-page.teamCard`, `singleGroupPage.content.trialSection`, `contact.content.trialMessage`) whose defaults live in the web app. The article query projects the groups whose `newsCategory` is one of the article's categories, a pure helper turns them into card targets. The contact form reads `?gruppe=<department>/<group>` in the browser and submits `gruppe:<department>/<group>`, which the server action resolves to the published group's `email`.

**Tech Stack:** Next.js App Router, Sanity (`defineQuery`, TypeGen), react-hook-form + Zod, next-safe-action, Vitest (`vite-plus/test`), Playwright with recorded fixtures.

**Spec:** `docs/superpowers/specs/2026-12-19-web-423-team-card-and-trial-design.md`

## Global Constraints

- Every visible text of both cards is editable; every new studio field is optional and its description names the default the website shows.
- Defaults (verbatim): card title „Mitmachen“, card text „Lust bekommen, selbst mitzumachen? Hier erfährst du, wann und wo trainiert wird.“, buttons „Zur Mannschaft“ / „Zur Gruppe“ / „Zur Abteilung“; trial title „Probetraining“, trial text „Lust mitzumachen? Komm unverbindlich zu einem Probetraining. Schreib uns vorher kurz, dann melden sich die Trainer bei dir.“, trial button „Probetraining anfragen“; message „Hallo, ich möchte gern ein Probetraining machen.“
- The query parameter and every client prop carry a group path, never an address (WEB-410).
- `/kontakt` stays static: no `searchParams` in the page.
- Studio titles and descriptions German; code, comments, docs English.

## Review Focus

- A `?gruppe=` value no group has (typo, renamed group, `../`): the form ignores it and shows the plain receiver list.
- A crafted receiver `gruppe:x/y` posted directly to the action: refused with „Unbekannter Empfänger.“, nothing mailed.
- A visitor who already typed a message, then the preselection runs (hydration order): the typed text is kept, only an empty message is prefilled.
- An article whose categories match groups in two departments: one target per department, no duplicate.
- A matched group without department slug or own slug (no page): left out of the card.

---

### Task 1: Studio text fields

**Files:**

- Modify: `apps/studio/schemas/single-pages/news-article.ts`, `apps/studio/schemas/single-pages/single-group/index.ts`, `apps/studio/schemas/single-pages/single-group/_groups.ts`, `apps/studio/schemas/single-pages/contact.ts`
- Create: `apps/studio/schemas/single-pages/single-group/trial.ts`
- Test: `apps/studio/schemas/single-pages/news-article.test.ts`, `apps/studio/schemas/single-pages/single-group/trial.test.ts`, existing `apps/studio/schemas/groups.test.ts`

**Interfaces:**

- Produces (schema → generated types): `news-article-page.teamCard { title?, text?, teamButtonLabel?, groupButtonLabel?, departmentButtonLabel? }`; `singleGroupPage.content.trialSection { title?, text?, buttonLabel? }`; `contact.content.trialMessage?: string`.

- [ ] Step 1: Tests: `news-article-page` has the tabs `general` („Allgemein“) and `teamCard` („Mitmachen-Karte“) and a `teamCard` object with the five fields, none required; `trialSection` sits in the tab `trial` („Probetraining“) with `title`, `text`, `buttonLabel`; each description names its default.
- [ ] Step 2: Run `pnpm --filter studio test` — the new cases fail.
- [ ] Step 3: Implement. `teamCard` and `trialSection` are `object` fields of `string`/`text` fields; `trialMessage` is `text` (rows 3) in `contact.content`.
- [ ] Step 4: `pnpm --filter studio test` passes (including `groups.test.ts`), then `pnpm run extract-types && pnpm run typegen:sanity` from the root.

### Task 2: Shared helpers and defaults

**Files:**

- Create: `apps/web/src/constants/join.ts`, `apps/web/src/utils/trial.ts`, `apps/web/src/utils/team-card.ts`
- Test: `apps/web/src/utils/trial.test.ts`, `apps/web/src/utils/team-card.test.ts`

**Interfaces:**

- Produces: `TEAM_CARD_DEFAULTS`, `TRIAL_DEFAULTS` (`{ title, text, buttonLabel }`), `TRIAL_MESSAGE_DEFAULT` in `constants/join.ts`.
- Produces in `utils/trial.ts`: `TRIAL_GROUP_PARAM = 'gruppe'`, `CONTACT_FORM_ID = 'kontaktformular'`, `getTrialRequestHref(department: string, group: string): string` → `/kontakt?gruppe=<department>/<group>#kontaktformular` (segments URI-encoded); `toTrialReceiver(path: string): string` → `gruppe:<path>`; `parseTrialReceiver(value: string): { department: string; slug: string } | undefined` (exactly two non-empty slug segments `[a-z0-9-]+`, else `undefined`).
- Produces in `utils/team-card.ts`: `getTeamCardTargets(teams: readonly TeamCardGroup[]): TeamCardTarget[]` with `TeamCardTarget = { kind: 'team' | 'group' | 'department'; href: string; title: string; subtitle?: string; image?: <Sanity image> }`. Groups without a resolvable `getInternalHref` are dropped first; then grouped by department slug in input order: one group → `team` (department `isTeamSport`) or `group` with `subtitle` = department title and the group's `featuredImage`; several → `department` with its `cardImage`.

- [ ] Step 1: Tests for `getTrialRequestHref`, `toTrialReceiver`/`parseTrialReceiver` (round trip, `../x`, `a/b/c`, empty, upper case → `undefined`), `getTeamCardTargets` (none → `[]`; one team-sport group → `team`; one other group → `group`; four groups in one department → one `department`; two departments → two targets; group without department slug → dropped).
- [ ] Step 2: Run `pnpm --filter web exec vp test run src/utils/trial.test.ts src/utils/team-card.test.ts` — fail.
- [ ] Step 3: Implement.
- [ ] Step 4: Same command passes.

### Task 3: Article card

**Files:**

- Modify: `apps/web/src/lib/sanity/queries/pages/news-article.ts`, `apps/web/src/app/news/[category]/[slug]/page.tsx`, `apps/web/src/app/api/revalidate/route.ts`
- Create: `apps/web/src/app/news/[category]/[slug]/_sections/team-card.tsx`
- Test: `.../_sections/team-card.test.tsx`, `apps/web/src/app/api/revalidate/route.test.ts`

**Interfaces:**

- Consumes: `getTeamCardTargets`, `TEAM_CARD_DEFAULTS`.
- Produces: `newsArticleContentQuery` adds `"teams": *[_type == 'group' && defined(slug.current) && defined(department->slug.current) && newsCategory._ref in ^.categories[]._ref] | order(department->sortOrder asc, sortOrder asc) { _type, featuredImage, "slug": slug.current, title, "department": department->{ cardImage, isTeamSport, "slug": slug.current, title } }`; `newsArticleHeroQuery` adds `teamCard`. `TeamCard({ targets, texts })` renders nothing for no target.

- [ ] Step 1: Tests: card shows the heading (h2) and text, per target the image alt, title, subtitle and a link whose name is the matching button label and whose `href` is the target's; editor texts replace the defaults; no targets → renders nothing. Revalidate: `group` and `department` also revalidate `/news/[category]/[slug]` (page) and `/kontakt`.
- [ ] Step 2: Run — fail.
- [ ] Step 3: Implement; the card is the first item of the `aside`, `stegaClean` only on values compared or used in `href`.
- [ ] Step 4: Run `pnpm run typegen:sanity`, tests pass.

### Task 4: Trial section on the group page

**Files:**

- Create: `apps/web/src/app/angebot/[group]/[singleGroup]/_sections/trial.tsx`
- Modify: `apps/web/src/app/angebot/[group]/[singleGroup]/page.tsx`
- Test: `.../_sections/trial.test.tsx`

**Interfaces:**

- Consumes: `getTrialRequestHref`, `TRIAL_DEFAULTS`; `offerGroupsGroupPageQuery` already returns the whole document, so `page.content.trialSection` needs no query change.
- Produces: `Trial({ href, texts })`.

- [ ] Step 1: Tests: heading „Probetraining“ (h2), the text, a link „Probetraining anfragen“ to `/kontakt?gruppe=tanzen/little-diamonds#kontaktformular`; editor texts replace defaults.
- [ ] Step 2–4: fail, implement (rendered after `Training`), pass.

### Task 5: Contact form preselection and server lookup

**Files:**

- Modify: `apps/web/src/lib/sanity/queries/pages/contact.ts`, `apps/web/src/app/kontakt/page.tsx`, `apps/web/src/components/section/contact-form.tsx`, `apps/web/src/actions/send-contact-form.ts`
- Create: `apps/web/src/hooks/use-search-param.ts`
- Test: `apps/web/src/components/section/contact-form.test.tsx`, `apps/web/src/actions/send-contact-form.test.ts`, `apps/web/src/lib/sanity/queries/pages/contact.test.ts`

**Interfaces:**

- Consumes: `TRIAL_GROUP_PARAM`, `CONTACT_FORM_ID`, `toTrialReceiver`, `parseTrialReceiver`, `TRIAL_MESSAGE_DEFAULT`.
- Produces: `contactPageQuery` adds `"trialGroups": *[_type == 'group' && defined(slug.current) && defined(department->slug.current)] | order(title asc) { "path": department->slug.current + "/" + slug.current, title }`; `trialGroupReceiverQuery = *[_type == 'group' && slug.current == $slug && department->slug.current == $department][0] { email, "name": title }`; `useSearchParam(name: string): string | null` (`useSyncExternalStore`, `null` on the server and during hydration); `ContactForm` props `trialGroups?`, `trialMessage?`; the section carries `id="kontaktformular"`.

- [ ] Step 1: Tests: with `?gruppe=tanzen/little-diamonds` in `location` and the group in `trialGroups`, the select shows „Little Diamonds“ selected and the message holds the default (or the editor's) text; a typed message is not overwritten; an unknown path changes nothing; submitting sends `receiver: 'gruppe:tanzen/little-diamonds'`. Action: a group receiver mails the group's address (production `NODE_ENV`) with the group title as receiver name; an unknown group or a malformed value is refused with „Unbekannter Empfänger.“ and sends nothing; the group lookup reads `published` with tags `group`, `department`. Query test: `contactPageQuery` projects no `email`.
- [ ] Step 2–4: fail, implement, pass.

### Task 6: E2E, fixtures, docs

**Files:**

- Modify: `apps/web/e2e/specs/offers.spec.ts`, `apps/web/e2e/specs/news.spec.ts`, fixtures in `apps/web/e2e/fixtures/sanity/`, visual baseline `news-article` if the card appears on it, `apps/web/AGENTS.md`, `apps/studio/AGENTS.md`

- [ ] Step 1: Specs: from the first group page „Probetraining anfragen“ leads to `/kontakt?gruppe=…`, where the receiver shows the group and the message is prefilled; the newest article shows the card and its link opens a page below `/angebot/`.
- [ ] Step 2: Rewrite the fixtures of the changed queries from the `development` API answers for the exact requests (scratchpad script, keyed with `fixtureKey`), delete the orphaned ones, and search the run log for „No Sanity fixture“.
- [ ] Step 3: `pnpm run test:e2e` green on an own port if 3100 is busy; update the `news-article` baseline in the container if it changed.
- [ ] Step 4: Document the card, the trial link, the group receiver and the revalidation in both `AGENTS.md`; `pnpm run lint`, `format:check`, `typecheck`, `knip`, `test` green.

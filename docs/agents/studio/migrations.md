# Content migrations

Read this when you write or run a content migration. It belongs to [`apps/studio/AGENTS.md`](../../../apps/studio/AGENTS.md).

## Content migrations

A schema change that moves existing data comes with a migration in `migrations/<id>/index.ts` (`defineMigration` from `sanity/migrate`), next to a test for its pure parts. `sanity migration run` does a dry run by default and needs both the project and the dataset:

```bash
pnpm exec sanity migration run <id> --project j4rxwl5m --dataset development
pnpm exec sanity migration run <id> --project j4rxwl5m --dataset development --no-dry-run
```

Run it on `development` first (the e2e fixtures are recorded from there), then on `production`, and before the change ships if the website reads the new shape. Without an interactive terminal, for instance from an agent, the real run also needs `--no-confirm`: the CLI refuses to show its confirmation prompt there and aborts.

`about-us-drop-long-vision` (WEB-150) removes `longVision` and `longVisionTitle` from the vision section of the club page. Run it only after `scripts/create-values-page.ts` has taken the long vision over into the values page of the same dataset, and on `production` only after the deploy that no longer shows the dialog: the old website reads both fields. Both datasets are done: on `development` the fields had already been removed in the studio, `production` ran the script and the migration around the release of 2026-11-15.

`news-article-heading-levels` (WEB-301) sets every H3 before the first H2 of a `news.article` to H2, drafts included; an H3 below an H2 stays, and a second run changes nothing. The website renders both styles, so it needs no deploy and can run whenever. On the page an H2 is larger than an H3, which is the visible part of the change. Both datasets ran it on 2026-11-15: `development` changed 64 articles (two of them drafts) and 207 headings, `production` 67 articles (three of them drafts) and 216 headings.

`department-faqs` and `faq-drop-assignment` (WEB-431) run in this order: the first fills `faqs` of every department from the former `departments` and `sortOrder` of the questions, the second removes those fields. A published department only gets published questions with their published assignment, so the live website does not change; its draft gets the newest version of every question, and a question without a published version as the weak reference the studio writes itself. A published department that needs a draft for that and has none gets one. On `production` the order around the release matters, because the old website reads only `departments` and `sortOrder` of a question and the new one only `faqs`. Run `department-faqs` (dry run, then for real) right before the release PR is merged: it only adds `faqs`, which the old website ignores. Leave every FAQ assignment alone until the new deploy is live; the old studio shows `faqs` as an unknown field and offers to remove it. Run `faq-drop-assignment` after the deploy. While no question is published, the order has no visible effect. Then publish the FAQ drafts of WEB-417, the questions before the departments. `development` ran both on 2026-11-09; it held no FAQ, so nothing changed. `production` ran them around the release of the same day: `department-faqs` gave the drafts of the six departments their 32 questions, all still unpublished, and `faq-drop-assignment` cleared the 22 questions.

# Sonar rules switched off in `sonar.issue.ignore.multicriteria` (WEB-387)

The rules for adding one are in [`../agents/sonarqube.md`](../agents/sonarqube.md). Current entries:

- `css:S8776` and `css:S8767` in `apps/web/src/app/globals.css`: the CSS analyzer does not know Tailwind v4's `@utility`, so the nesting and the declarations inside a utility look invalid to it.
- `typescript:S5257` and `typescript:S6819` in `packages/email/**`: mail clients need `<table role="presentation">` for layout. oxlint's `jsx-a11y/prefer-tag-over-role` is off there for the same reason.
- `typescript:S6819` in `apps/web/src/components/with-logic/search/search-panel-hits.tsx`: the search panel is an ARIA combobox whose focus stays in the input while `aria-activedescendant` walks the options, links with thumbnails. A `select` or `datalist` can do neither, and a `fieldset` is no group of a listbox; the two `oxlint-disable-next-line` comments there say the same.
- `typescript:S6807` in `apps/web/src/app/news/_sections/category-combobox.tsx` (WEB-448): the placeholder of the category combobox is a collapsed combobox without a list yet. ARIA asks for `aria-controls` only while the list is shown, and Base UI's own server markup leaves it out the same way; the `oxlint-disable-next-line jsx-a11y/role-has-required-aria-props` there says the same.
- `typescript:S9382` in `apps/studio/scripts/**`: the import and migration scripts work one item at a time on purpose, and every such loop gives its reason in an `oxlint-disable-next-line no-await-in-loop`.
- `typescript:S4790` in `apps/studio/scripts/ocr-echo.ts`: the TSG-Echo text layer script hashes a PDF with SHA-1 only to compare it with the `sha1hash` Sanity stores for every asset. It protects nothing, and Sanity offers no other hash to compare.
- `typescript:S7503` everywhere: oxlint's `typescript/promise-function-async` requires every function that returns a promise to be `async`, which Sonar reports as an `async` function without `await`.

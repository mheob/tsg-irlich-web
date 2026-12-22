# TSG-Echo

Read this when you touch TSG-Echo issues, the archive import or the text layer. It belongs to [`apps/studio/AGENTS.md`](../../../apps/studio/AGENTS.md).

## TSG-Echo issues

`echo.issue` holds one issue of the club magazine. Editors fill in title, slug, release date, PDF, intro and meta; everything in the group "Seiten (automatisch)" (`pages`, `extractedText`, `render`) is read-only and written by the web app's render route (`apps/web/src/app/api/echo/render`), which a webhook calls (see `docs/SANITY_WEBHOOK_SETUP.md`). `render.status` is `pending`, `done` or `failed`; `render.error` carries the German reason of a failure. The document action "Seiten neu erzeugen" (`actions/regenerate-echo-pages.tsx`) removes `render` from the draft through the Actions API (`useClient().action` with `sanity.action.document.edit`, which first creates the draft from the published issue), which makes the webhook fire again. A run still `pending` 15 minutes after `render.startedAt` was cut off by the platform; the list then shows "Abgebrochen – „Seiten neu erzeugen“". `validatePdfFile` (`shared/fields/pdf.ts`) checks the extension in the asset reference, because the stored value carries no mime type. The AI Assist preset "Intro erzeugen" in `plugins/assist.ts` reads `extractedText` through a `fieldRef`. A PDF without a text layer leaves it nothing to work with; [TSG-Echo text layer](#tsg-echo-text-layer) gives such a PDF one.

`indexable` ("In Suchmaschinen auffindbar", initially on) decides whether search engines may find an issue. Off, the website marks its page `noindex, nofollow`, leaves it out of the sitemap and serves its files through `/echo-archiv` with `X-Robots-Tag: noindex` (WEB-367). The import of the old issues switches it off. It only fully works if it is off before an issue is first published: Sanity serves every asset under a content-hash URL that stays live, so a PDF or a page image that was public once stays reachable at its old CDN address, and uploading the same file again gives the same URL.

`echoOverview` is the singleton behind `/verein/echo`, with the fixed slug `echo`. It is an internal link target, so the "Verein" menu can link the archive; the web app resolves it by type, not by slug (`getHrefForType` in `apps/web/src/utils/links.ts`).

## TSG-Echo archive import

`scripts/import-echo.ts` imports the old issues once into the Content Release "TSG-Echo-Archiv" (id `tsg-echo-archiv`, WEB-354). The modules under `scripts/import-echo/` take their collaborators as arguments and are tested without Sanity, pdf.js or the network.

**Input.** The PDFs live in a folder in the home directory and **outside the repository** (the script refuses anything else), next to a `manifest.json` with one entry per issue. `datei` is relative to the folder, and the list comes from WEB-353:

```json
[
	{
		"datei": "1979 Erste Exemplare/1979_01.pdf",
		"titel": "TSG ECHO 1979 Nr. 1",
		"erscheinungsdatum": "1979-03-01"
	}
]
```

**Running it.** A dry run is the default. It renders every PDF locally and checks what already exists, but writes nothing and drafts no intro:

```bash
pnpm --filter studio run import:echo --dataset development --folder ~/echo-archiv
ANTHROPIC_API_KEY=… pnpm --filter studio run import:echo --dataset development --folder ~/echo-archiv --no-dry-run
```

`--no-intro` imports without intros and without a key. `--manifest <file>` reads another `.json` list inside the folder; nothing outside it is read, and a file that is no JSON is not quoted in the error. `--release <id>` fills another release than `tsg-echo-archiv`; a later run needs one once the first release is published or archived. `sanity exec --with-user-token` writes as the logged-in user, so run `pnpm exec sanity login` first. `ANTHROPIC_API_KEY` only ever comes from the shell. It does not belong in `.env`, Vercel or `turbo.json`.

**What it writes.** Per issue:

- the PDF as `<slug>.pdf`
- every page as `echo-<hash>-seite-<nnn>.jpg`
- a version `versions.tsg-echo-archiv.echo-archiv-<file name>` with `indexable: false` and a finished `render` whose `source` is the PDF, so the render webhook skips it

The intro is a draft from the cover, the next two pages and the text layer (`claude-sonnet-5-5`). The prompt forbids names and contact data. Before a real run with intros, the script asks the API once whether the key may use the model, and stops before anything is written if it may not. A busy API (429, 5xx, 529) gets two more attempts per issue, as long as `retry-after` asks. An answer that stopped early (`max_tokens`, `refusal`) counts as failed. An issue whose intro still could not be drafted is imported without one and listed at the end. A rerun skips it, so its intro is written in the studio.

**Reruns.** The id comes from the file name. A rerun skips every issue that exists as published document, draft or version in the release, and imports an interrupted issue again. Sanity deduplicates its assets by content hash. A release that is no longer open (published, scheduled, archived) is refused before anything is uploaded; the message names `--release <neue-id>`.

**Before publishing.** Every run ends by checking that no `echo.issue` before 2013 is indexable, in any version. It exits with 1 if one is, or if an issue failed. The same check in Vision, perspective `raw`:

```groq
*[_type == "echo.issue" && releaseDate < "2013-01-01" && indexable != false]._id
```

The editors then review the intros in the release and publish it as a whole. Archiving the release in the studio discards its versions, but the archived release keeps its id. To start over, run again with `--release <neue-id>`.

**Privacy.** An uploaded asset is public on `cdn.sanity.io` from the moment of the upload, even while its document waits in the release. Its URL is not guessable, but the dataset is no place for test copies of real issues: try the script with synthetic PDFs.

## TSG-Echo text layer

`scripts/ocr-echo.ts` gives the PDFs without a text layer one and swaps them into the issues (WEB-402). The render route and the import only read a PDF's text layer, so the 26 scans of 1979–1988 had an empty `extractedText`, and the rasterized web PDFs of 2024 and 2025 only the text of their ads. That left „Intro erzeugen“ and the website search without the club's topics. The script fixes the PDF itself, so nothing that reads it needs to know about OCR. The modules under `scripts/ocr-echo/` take their collaborators as arguments and are tested without Sanity, pdf.js, OCRmyPDF or the network; the folder rules are shared with the import (`scripts/shared/archive-folder.ts`).

**Tools.** OCRmyPDF and Tesseract's German, once per machine:

```bash
brew install ocrmypdf tesseract-lang
```

The script checks both before it touches anything, and only when an entry needs OCR. It runs OCRmyPDF with `--mode skip --language deu --output-type pdf --optimize 0`: only pages without text are recognized, the text sits invisibly on top, and the page images stay byte for byte as they were.

**Input.** The archive folder (the same rules as for the import: in the home directory, outside the repository) holds an `ocr-manifest.json`, which names the issue whose PDF each file replaces. `dokument` is the published id, without `drafts.`:

```json
[
	{ "datei": "1979 Erste Exemplare/1979_01.pdf", "dokument": "echo-archiv-1979-01" },
	{ "datei": "ab 2024 (neues ECHO)/2024_TSG_Echo_45_Jahre_Web_Text.pdf", "dokument": "echo-2024" }
]
```

The ids of the imported scans are `echo-archiv-<file name>`, as the import derives them. `--manifest <file>` reads another `.json` list inside the folder.

**Running it.** A dry run is the default. It already recognizes, but writes nothing to Sanity:

```bash
pnpm --filter studio run ocr:echo --dataset development --folder ~/dev/customer/tsg/echo-archiv
pnpm --filter studio run ocr:echo --dataset development --folder ~/dev/customer/tsg/echo-archiv --no-dry-run
```

`development` comes first, since staging renders its issues; then `production`. Run `pnpm exec sanity login` first, the script writes as the logged-in user.

**What it does per entry.**

- A PDF with text on every page is taken as it is. Any other goes through OCRmyPDF into `mit-textebene/<same path>` inside the folder, through a `.tmp` file that only becomes the result once complete. An earlier result there is reused; delete it to recognize the PDF again.
- It swaps only in the draft. An issue with a draft gets its `pdf.asset` replaced, against the revision it read. An issue that only exists published gets a new draft with the new PDF and stays as it is until an editor publishes the draft: a published issue drops off the website while its pages are rendered again, and stays off when that fails. An issue in a release is refused with the release's name, because publishing the release would bring the old PDF back.
- The upload keeps the old PDF's file name. `render` is not touched: its `source` no longer matches the PDF, so the render webhook fires.
- It waits until the webhook has rebuilt pages and `extractedText`, polling every 5 s, so one render runs on Vercel at a time. A render that does not start within 2 minutes points at the webhook; one not done after 15 minutes fails the entry.
- A rerun skips every issue whose PDF already has the same `sha1hash` and a finished render, and waits for one still rendering. One whose render failed, or has been `pending` for more than 15 minutes because the platform cut it off, asks for „Seiten neu erzeugen“ in the studio and a new run. Only issues of type `echo.issue` are looked up, so a mistyped id cannot swap the PDF of another document.

A failed entry does not stop the others. The run ends with a summary and exits with 1 if an entry failed. The old PDFs and page images stay in the dataset as unused assets, reachable at their CDN addresses; the intros are written afterwards in the studio with „Intro erzeugen“.

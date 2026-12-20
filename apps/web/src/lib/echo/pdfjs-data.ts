import { readdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import { PDFJS_VERSION, renderPdfPages } from '@tsgi-web/pdf-pages';
import type { RenderedPage } from '@tsgi-web/pdf-pages';

/**
 * Finds the pdfjs-dist package whose data files pdf.js reads at runtime. A Next.js bundle cannot
 * resolve the package by name, so the path is built from the working directory, which is the app
 * directory both locally and on Vercel. The pnpm store sits in one of two places: two levels above
 * the app in the monorepo (locally and in the Vercel deploys until December 2026), or inside the
 * app directory, where the Vercel build of 18 December 2026 put it (`/var/task/apps/web/node_modules`).
 * `outputFileTracingIncludes` in `next.config.ts` ships the files from the monorepo store, and the
 * deploy keeps them in whichever store it uses, so both are tried.
 *
 * @param appDir - The app directory, `apps/web`.
 * @returns The pdfjs-dist directory. `renderPdfPages` fails with this path when it is wrong.
 */
async function findPdfjsDataDir(appDir: string = process.cwd()): Promise<string> {
	const name = `pdfjs-dist@${PDFJS_VERSION}`;
	const stores = [
		path.join(appDir, '..', '..', 'node_modules', '.pnpm'),
		path.join(appDir, 'node_modules', '.pnpm'),
	];
	const listings = await Promise.all(
		stores.map(async (store) => ({
			entries: await readdir(store).catch((): string[] => []),
			store,
		})),
	);
	for (const { entries, store } of listings) {
		const entry = entries.find(
			(candidate) => candidate === name || candidate.startsWith(`${name}_`),
		);
		if (entry) {
			return path.join(store, entry, 'node_modules', 'pdfjs-dist');
		}
	}
	return path.join(stores[0] ?? appDir, name, 'node_modules', 'pdfjs-dist');
}

/**
 * Renders the pages of a PDF with the data files of the deployed pdfjs-dist.
 *
 * @param bytes - The PDF.
 * @yields {RenderedPage} One rendered page after the other.
 */
async function* renderPdfPagesWithData(bytes: Uint8Array): AsyncGenerator<RenderedPage> {
	yield* renderPdfPages(bytes, { dataDir: await findPdfjsDataDir() });
}

export { findPdfjsDataDir, renderPdfPagesWithData };

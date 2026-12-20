import process from 'node:process';

import { withBotId } from 'botid/next/config';
import type { NextConfig } from 'next';

// With the extension: Node.js loads this file with its own TypeScript support, as an ES module.
import { getLegacyRedirects } from './src/lib/redirects/legacy-redirects.ts';

/**
 * The overviews that page through their content. A page that reads its search parameters renders on
 * every request, so each one serves only its first page itself, and the later pages come from the
 * route below it, `<overview>/seite/[page]`, which is rendered once and cached like any static page.
 * The address of a later page is that path (WEB-462): Next.js predicts a route from its path alone
 * once a cached entry has expired, which a `?seite=N` rewrite to it would defeat.
 */
const PAGINATED_OVERVIEWS = ['/news', '/news/:category', '/verein/echo'];

/**
 * A later page in the query string of the former address: 2 or more, without leading zeros. Next.js
 * anchors the pattern. The first page, and anything that is no page number, stays with the overview.
 */
const LATER_PAGE_QUERY = {
	key: 'seite',
	type: 'query',
	value: String.raw`(?<page>[2-9]|[1-9]\d+)`,
} as const;

/**
 * The end-to-end build: the Playwright web server sets `E2E_MOCK=1` for `next build` and
 * `next start`, and nothing else does. BotID only works on Vercel, and the MSW preload cannot
 * replace a module inside the Turbopack bundle, so this build swaps both entry points of the package
 * for stubs and leaves out the rewrites of `withBotId`. The app keeps calling `checkBotId()`.
 */
const isE2eBuild = process.env.E2E_MOCK === '1';

const E2E_BOTID_ALIASES = {
	'botid/client/core': './e2e/mocks/botid-client.ts',
	'botid/server': './e2e/mocks/botid-server.ts',
};

const nextConfig: NextConfig = {
	experimental: {
		serverActions: {
			bodySizeLimit: '10mb',
		},
		useTypeScriptCli: true,
	},
	images: {
		formats: ['image/avif', 'image/webp'],
		remotePatterns: [
			{
				hostname: 'cdn.sanity.io',
				protocol: 'https',
			},
			{
				hostname: 'uploads.linear.app',
				protocol: 'https',
			},
		],
	},
	// pdf.js reads its WebAssembly decoders, fonts, CMaps and ICC profiles from disk at runtime,
	// which output tracing cannot see. Without the decoders black-and-white scans render blank.
	// The Vercel build of 18 December 2026 no longer matched the pnpm store glob, so the files are
	// also taken through the workspace link of `@tsgi-web/pdf-pages`, which matches there.
	outputFileTracingIncludes: {
		'/api/echo/render': [
			'../../node_modules/.pnpm/pdfjs-dist@*/node_modules/pdfjs-dist/{cmaps,iccs,standard_fonts,wasm}/**/*',
			'../../packages/pdf-pages/node_modules/pdfjs-dist/{cmaps,iccs,standard_fonts,wasm}/**/*',
		],
	},
	// The former address of a later page, `?seite=N`, goes to its path. Next.js carries the query
	// string of a request over to a redirect, so the target keeps a `?seite=N` the page ignores; its
	// canonical URL is the plain path. The addresses of the old WordPress site follow (WEB-420).
	// oxlint-disable-next-line typescript/require-await -- Next.js takes an async function only
	redirects: async () => [
		...PAGINATED_OVERVIEWS.map((overview) => ({
			destination: `${overview}/seite/:page`,
			has: [LATER_PAGE_QUERY],
			permanent: true,
			source: overview,
		})),
		...getLegacyRedirects(),
	],
	// @napi-rs/canvas ships a native binary that Turbopack cannot bundle ("non-ecmascript
	// placeable asset"); pdfjs-dist stays external with it so its worker resolves next to it.
	serverExternalPackages: ['@napi-rs/canvas', 'pdfjs-dist'],
	...(isE2eBuild && { turbopack: { resolveAlias: E2E_BOTID_ALIASES } }),
};

export default isE2eBuild ? nextConfig : withBotId(nextConfig);

import { openFirstArticle, waitForPage } from '../support/navigation';
import { expect, test } from '../support/test';

test.describe('news', () => {
	test('switches to a category with the combobox and back to all news', async ({ page }) => {
		// Two page loads, two hydrations, a client-side navigation and two list animations. In the
		// emulated WebKit of the local screenshot container that sometimes takes longer than the default
		// 30 s, while every step passes; the list alone can sit in its enter transition for two seconds.
		test.slow();

		await page.goto('/news');
		await waitForPage(page);

		const combobox = page.getByRole('combobox', { name: 'News-Kategorie' });

		await expect(combobox).toHaveValue('Alle News');

		// `waitForPage` proves the App Router exists, not that this island is hydrated. The server renders
		// a read-only placeholder, and only a hydrated one loads the combobox when it is pressed, which
		// then opens its list (WEB-448). Opening the list, retried until it works, doubles as the wait
		// for hydration and for the combobox to load; typing before that would land in the placeholder.
		await expect(async () => {
			await combobox.click();

			await expect(page.getByRole('listbox')).toBeVisible({ timeout: 1000 });
		}).toPass();

		await combobox.fill('fu');
		await page.getByRole('option', { name: /^Fußball, \d+ Artikel$/u }).click();

		await expect(page).toHaveURL('/news/fussball');

		await waitForPage(page);

		await expect(combobox).toHaveValue('Fußball');

		await combobox.click();
		await page.getByRole('option', { name: /^Alle News, \d+ Artikel$/u }).click();

		await expect(page).toHaveURL('/news');
	});

	test('fits the overview into the viewport where the latest news split into two columns', async ({
		isMobile,
		page,
	}) => {
		test.skip(isMobile, 'the two-column layout starts at the desktop breakpoint');

		// Tailwind's `lg` breakpoint: the narrowest width at which the article cards beside the lead
		// article share their space with an image, which leaves the category badges the least room.
		await page.setViewportSize({ height: 900, width: 1024 });
		await page.goto('/news');
		await waitForPage(page);

		const { clientWidth, scrollWidth } = await page.evaluate(() => ({
			clientWidth: document.documentElement.clientWidth,
			scrollWidth: document.documentElement.scrollWidth,
		}));

		expect(scrollWidth).toBe(clientWidth);
	});

	// The first page; page 2 has a test of its own below.
	test('shows how many articles and pages the overview holds', async ({ page }) => {
		await page.goto('/news');
		await waitForPage(page);

		const pagination = page.getByRole('navigation', { name: 'Seiten' });

		await expect(page.getByText(/^Artikel 4–9 von \d+$/u)).toBeVisible();
		await expect(pagination.getByRole('link', { name: 'Seite 1' })).toHaveAttribute(
			'aria-current',
			'page',
		);
		await expect(pagination.getByRole('link', { name: 'Nächste Seite' })).toHaveAttribute(
			'href',
			'/news/seite/2',
		);
		await expect(pagination.getByRole('link', { name: 'Vorherige Seite' })).toHaveCount(0);
	});

	// WEB-415, WEB-462: a later page has a path of its own and is cached like any static page. Page 2
	// is the only later page the fixtures hold.
	test('serves a later page of the overview under its own address', async ({ page }) => {
		await page.goto('/news/seite/2');
		await waitForPage(page);

		const pagination = page.getByRole('navigation', { name: 'Seiten' });

		await expect(page).toHaveURL('/news/seite/2');
		await expect(page.getByText(/^Artikel 10–15 von \d+$/u)).toBeVisible();
		await expect(pagination.getByRole('link', { name: 'Seite 2' })).toHaveAttribute(
			'aria-current',
			'page',
		);
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
			'href',
			/\/news\/seite\/2$/u,
		);
		// The trail is the overview's: the page segment must not show through.
		await expect(page.getByRole('navigation', { name: 'breadcrumb' })).not.toContainText('Seite');
	});

	test('sends the former address of a later page to its path', async ({ page }) => {
		const response = await page.request.get('/news?seite=2', { maxRedirects: 0 });

		expect(response.status()).toBe(308);
		// Next.js carries the query string over; the page ignores it.
		expect(response.headers().location).toBe('/news/seite/2?seite=2');
	});

	// WEB-461: paging must not move the links away from the pointer, however tall the page above is.
	test('keeps the pagination where it is in the window when paging', async ({ page }) => {
		await page.goto('/news');
		await waitForPage(page);

		const pagination = page.getByRole('navigation', { name: 'Seiten' });
		await pagination.scrollIntoViewIfNeeded();
		const before = await pagination.boundingBox();

		await pagination.getByRole('link', { name: 'Seite 2' }).click();

		await expect(page).toHaveURL('/news/seite/2');
		await expect(page.getByText(/^Artikel 10–15 von \d+$/u)).toBeVisible();

		const after = await pagination.boundingBox();

		expect(after?.y).toBeCloseTo(before?.y ?? Number.NaN, 0);
	});

	// WEB-462: once a cached route has expired, Next.js predicts the route from the path alone. A
	// later page must then still show its own content.
	test('keeps showing the page that was clicked after the cache expired', async ({ page }) => {
		await page.clock.install();
		await page.goto('/news');
		await waitForPage(page);
		await page.clock.fastForward('06:00');

		const pagination = page.getByRole('navigation', { name: 'Seiten' });
		await pagination.getByRole('link', { name: 'Seite 2' }).click();

		await expect(page).toHaveURL('/news/seite/2');
		await expect(page.getByText(/^Artikel 10–15 von \d+$/u)).toBeVisible();
	});

	// WEB-415: an article rendered under any category segment, and the cache would have kept a copy for
	// every one somebody typed. Only the headers are checked, not where a browser ends up: on the
	// first, uncached render of a redirect `next start` sends `Location` twice (Next.js 16.4 records it
	// in the cache entry and appends the entry's headers again), and WebKit joins both into one broken
	// URL. Vercel sends it once, on the first render as on every later one (checked on the preview of
	// WEB-415). Each project invents a category of its own, so both meet that first render.
	test('sends an article under another category on to its first category', async ({
		page,
	}, testInfo) => {
		await page.goto('/news');
		await waitForPage(page);

		const headline = page
			.getByRole('main')
			.getByRole('article')
			.first()
			.getByRole('heading')
			.first();
		const href = await headline
			.getByRole('link')
			.or(headline.locator('xpath=ancestor::a'))
			.first()
			.getAttribute('href');
		const slug = href?.split('/').at(-1) ?? '';

		const response = await page.request.get(`/news/erfunden-${testInfo.project.name}/${slug}`, {
			maxRedirects: 0,
		});
		const locations = response
			.headersArray()
			.filter(({ name }) => name.toLowerCase() === 'location')
			.map(({ value }) => value);

		expect(response.status()).toBe(308);
		expect(locations.length).toBeGreaterThan(0);
		expect(new Set(locations)).toStrictEqual(new Set([href]));
	});

	test('fits the page links of a long overview onto a narrow phone', async ({ page }) => {
		// The narrowest common phone: both arrows and all seven slots have to share 343 px.
		await page.setViewportSize({ height: 812, width: 375 });
		await page.goto('/news');
		await waitForPage(page);

		const pagination = page.getByRole('navigation', { name: 'Seiten' });

		// The first page of more than seven: pages 1 to 5, an ellipsis and the last page.
		await expect(pagination.getByRole('link', { name: /^Seite \d+$/u })).toHaveCount(6);

		const box = await pagination.getByRole('list').boundingBox();

		expect(box?.x).toBeGreaterThanOrEqual(0);
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375);
	});

	test('opens an article from the overview and walks back up the breadcrumb', async ({ page }) => {
		await page.goto('/news');

		await expect(page.getByRole('heading', { name: 'Das Aktuellste von der TSG' })).toBeVisible();

		const firstArticle = page.getByRole('main').getByRole('article').first();
		const headline = firstArticle.getByRole('heading').first();
		const headlineText = await headline.textContent();
		const title = headlineText?.trim() ?? '';

		await headline.getByRole('link').or(headline.locator('xpath=ancestor::a')).first().click();

		// The article's own headline is the page's h1, the overview only ever renders it as an h2.
		await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
		await expect(page).toHaveURL(/\/news\/[^/]+\/[^/]+/u);

		const breadcrumb = page.getByRole('navigation', { name: 'breadcrumb' });

		// The trail ends in the headline, not in the hero's title that every article shares.
		await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(title);

		const categoryLink = breadcrumb.getByRole('link').nth(2);
		const categoryText = await categoryLink.textContent();
		const categoryName = categoryText?.trim() ?? '';

		await categoryLink.click();

		await expect(page).toHaveURL(/\/news\/[^/]+$/u);
		// The category is named by its title, which heads its page, not by its humanised slug.
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(categoryName);
		await expect(page.getByRole('navigation', { name: 'breadcrumb' })).toContainText(categoryName);

		await breadcrumb.getByRole('link', { name: 'News', exact: true }).click();

		await expect(page).toHaveURL('/news');
	});

	test('leads from an article to the group or department it reports on', async ({ page }) => {
		await openFirstArticle(page);

		const card = page.getByRole('region', { name: 'Mitmachen' });
		const target = card
			.getByRole('link', { name: /^Zur (?:Mannschaft|Gruppe|Abteilung)$/u })
			.first();
		const href = await target.getAttribute('href');

		expect(href).toMatch(/^\/angebot\/[^/]+(?:\/[^/]+)?$/u);

		await target.click();

		await expect(page).toHaveURL(href ?? '');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	});

	test('serves the RSS feed', async ({ page }) => {
		const response = await page.request.get('/feed.xml');

		expect(response.status()).toBe(200);
		expect(response.headers()['content-type']).toContain('xml');
		expect(await response.text()).toContain('<rss');
	});
});

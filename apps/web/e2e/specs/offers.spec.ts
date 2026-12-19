import { openFirstDepartment, waitForPage } from '../support/navigation';
import { expect, test } from '../support/test';

test.describe('offers', () => {
	test('drills from the departments into a single group', async ({ page }) => {
		await page.goto('/angebot');

		await expect(
			page.getByRole('heading', { name: 'Unsere Abteilungen', exact: true }),
		).toBeVisible();

		await page.getByRole('link', { name: 'Mehr über "Fußball" erfahren' }).click();

		await expect(page).toHaveURL('/angebot/fussball');
		await expect(page.getByRole('heading', { name: 'Bereich: Fußball' })).toBeVisible();

		const firstGroup = page
			.getByRole('main')
			.getByRole('link', { name: /^Mehr über .* erfahren$/u })
			.first();
		const groupHref = await firstGroup.getAttribute('href');

		await firstGroup.click();

		await expect(page).toHaveURL(groupHref ?? '');

		// The trail names the department and the group by their titles, not by the slug or the
		// hero's title that every group shares.
		const breadcrumb = page.getByRole('navigation', { name: 'breadcrumb' });
		const groupHeading = await page.getByRole('heading', { level: 1 }).textContent();
		const groupName = groupHeading?.trim() ?? '';

		await expect(breadcrumb.getByRole('link', { exact: true, name: 'Fußball' })).toHaveAttribute(
			'href',
			'/angebot/fussball',
		);
		await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(groupName);
	});

	test('offers a group page for every department listed on the overview', async ({ page }) => {
		await page.goto('/angebot');

		const departmentLinks = page.getByRole('main').getByRole('link', {
			name: /^Mehr über .* erfahren$/u,
		});

		const hrefs = await departmentLinks.evaluateAll((links) =>
			links.map((link) => link.getAttribute('href') ?? ''),
		);

		expect(hrefs.length).toBeGreaterThan(0);

		for (const href of hrefs) {
			const response = await page.request.get(href);

			expect(response.status(), `${href} should render`).toBe(200);
		}
	});

	test('opens a question of the FAQ on a department page', async ({ page }) => {
		await page.goto('/angebot/fussball');
		await waitForPage(page);

		const question = page.getByRole('button', {
			name: 'Platzhalter: Was kostet die Mitgliedschaft?',
		});

		await expect(question).toHaveAttribute('aria-expanded', 'false');

		await question.click();

		await expect(question).toHaveAttribute('aria-expanded', 'true');
		await expect(page.getByText(/Die Beiträge stehen auf der Seite/u)).toBeVisible();
	});

	test('requests a trial from a group page with the group preselected as receiver', async ({
		page,
	}) => {
		await openFirstDepartment(page);
		await page
			.getByRole('main')
			.getByRole('link', { name: /^Mehr über .* erfahren$/u })
			.first()
			.click();

		await expect(page).toHaveURL(/\/angebot\/[^/]+\/[^/]+$/u);

		await waitForPage(page);
		const groupHeading = await page.getByRole('heading', { level: 1 }).textContent();
		const groupName = groupHeading?.trim() ?? '';
		const [, department, group] = new URL(page.url()).pathname.split('/').slice(1);

		await expect(page.getByRole('heading', { level: 2, name: 'Probetraining' })).toBeVisible();

		await page.getByRole('link', { name: 'Probetraining anfragen' }).click();

		// The address names the group by its path, never by an address (WEB-410).
		await expect(page).toHaveURL(`/kontakt?gruppe=${department}/${group}#kontaktformular`);
		await expect(page.getByRole('combobox', { name: 'Empfänger' })).toContainText(groupName);
		await expect(page.getByRole('textbox', { name: 'Nachricht' })).toHaveValue(
			'Hallo, ich möchte gern ein Probetraining machen.',
		);
	});
});

import type { Locator, Page } from '@playwright/test';

import { waitForPage } from '../support/navigation';
import { expect, test } from '../support/test';

/**
 * The mocked Linear API decides its answers from what a spec sends — see `FEEDBACK_SCENARIOS` and
 * `LINEAR_ISSUES` in `e2e/mocks/preload.ts`. A refused issue is steered by the reporter address, a
 * refused upload by the file name, and the ticket number of a created issue tells whether its
 * description links a screenshot that was really uploaded.
 */
const SERVER_ERROR_ADDRESS = 'fehler@tsg-irlich.test';
const UPLOAD_ERROR_FILE = 'fehler.png';
const PLAIN_ISSUE = 'WEB-000';
const ISSUE_WITH_SCREENSHOT = 'WEB-001';

const SUBMIT = 'Feedback senden';
const TITLE = 'Die Suche findet nichts';

/** The smallest valid PNG: one transparent pixel. Built here, so the upload needs no fixture file. */
const SCREENSHOT_PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
	'base64',
);

/**
 * A screenshot the way the file picker hands it to the page.
 *
 * @param name - The file name.
 * @returns The file for `setInputFiles`.
 */
function screenshot(name: string): { buffer: Buffer; mimeType: string; name: string } {
	return { buffer: SCREENSHOT_PNG, mimeType: 'image/png', name };
}

/**
 * Opens the feedback page and waits until its form is hydrated. The submit button stays disabled
 * until then (WEB-418), and react-hook-form resets the fields when it hydrates, so nothing may be
 * typed before.
 *
 * @param page - The page to open the form on.
 * @returns The form.
 */
async function openFeedbackForm(page: Page): Promise<Locator> {
	await page.goto('/kontakt/feedback');
	await waitForPage(page);

	const form = page.locator('form').filter({ has: page.getByRole('button', { name: SUBMIT }) });

	await expect(form.getByRole('button', { name: SUBMIT })).toBeEnabled();

	return form;
}

/**
 * Fills in the required fields and, if given, the reporter address.
 *
 * @param form - The feedback form.
 * @param email - The reporter address, which is optional in the form.
 */
async function fillFeedback(form: Locator, email?: string): Promise<void> {
	await form.getByRole('textbox', { name: 'Titel' }).fill(TITLE);
	await form
		.getByRole('textbox', { name: 'Beschreibung' })
		.fill('Nach der Eingabe von „Tanzen“ bleibt die Trefferliste leer.');

	if (email !== undefined) {
		await form.getByRole('textbox', { name: /E-Mail/u }).fill(email);
	}

	await form.getByRole('checkbox').check();
}

test.describe('feedback form', () => {
	test('reaches the screenshot upload with the keyboard', async ({ page }) => {
		await page.goto('/kontakt/feedback');
		await waitForPage(page);

		// The file input comes right before the e-mail field in the tab order, so one step back from
		// there has to land on it. Only a real browser can tell: jsdom applies no stylesheet, and an
		// input hidden with `display: none` drops out of the tab order only once the CSS is loaded.
		await page.getByRole('textbox', { name: /E-Mail/u }).focus();
		await page.keyboard.press('Shift+Tab');

		await expect(page.getByLabel(/Screenshots/u)).toBeFocused();
	});

	test('sends feedback and names its ticket number', async ({ page }) => {
		const form = await openFeedbackForm(page);

		const suggestion = form.getByRole('button', { name: 'Verbesserungsvorschlag' });
		await suggestion.click();

		await expect(suggestion).toHaveAttribute('aria-pressed', 'true');

		await fillFeedback(form, 'erika@mustermann.test');
		await form.getByRole('button', { name: SUBMIT }).click();

		await expect(page.getByText('Vielen Dank!')).toBeVisible();
		await expect(page.getByText('Dein Feedback wurde erfolgreich übermittelt.')).toBeVisible();
		await expect(
			page.getByText(`Deine Ticketnummer für Nachfragen lautet: ${PLAIN_ISSUE}.`),
		).toBeVisible();
	});

	test('uploads a screenshot and attaches it to the feedback', async ({ page }) => {
		const form = await openFeedbackForm(page);

		// The upload runs through `uploadToLinear`: the action asks the mock for an upload URL, puts the
		// file there with the header it was given and hands the asset URL back to the form.
		await form.getByLabel(/Screenshots/u).setInputFiles(screenshot('screenshot.png'));

		await expect(form.getByRole('img', { name: 'Screenshot 1' })).toBeVisible();
		await expect(form.getByText('1 / 5 Screenshots')).toBeVisible();

		await fillFeedback(form);
		await form.getByRole('button', { name: SUBMIT }).click();

		// The mock only hands out this number for an issue that links the file it received.
		await expect(
			page.getByText(`Deine Ticketnummer für Nachfragen lautet: ${ISSUE_WITH_SCREENSHOT}.`),
		).toBeVisible();
	});

	test('reports feedback that Linear refuses and keeps the entries', async ({ page }) => {
		const form = await openFeedbackForm(page);

		await fillFeedback(form, SERVER_ERROR_ADDRESS);
		await form.getByRole('button', { name: SUBMIT }).click();

		// The text below the title is next-safe-action's generic server error, which on purpose names
		// no reason, so only the alert itself is asserted.
		await expect(
			form.getByRole('alert').filter({ has: page.getByRole('heading', { name: 'Fehler' }) }),
		).toBeVisible();
		await expect(page.getByText('Vielen Dank!')).toBeHidden();
		await expect(form.getByRole('textbox', { name: 'Titel' })).toHaveValue(TITLE);
		await expect(form.getByRole('button', { name: SUBMIT })).toBeEnabled();
	});

	test('marks a screenshot whose upload failed and lets it be removed', async ({ page }) => {
		const form = await openFeedbackForm(page);

		await form.getByLabel(/Screenshots/u).setInputFiles(screenshot(UPLOAD_ERROR_FILE));

		const remove = form.getByRole('button', {
			name: `Fehlgeschlagenen Upload ${UPLOAD_ERROR_FILE} entfernen`,
		});

		await expect(remove).toBeVisible();
		await expect(form.getByText('0 / 5 Screenshots')).toBeVisible();

		await remove.click();

		await expect(remove).toBeHidden();
		await expect(form.getByRole('img', { name: UPLOAD_ERROR_FILE })).toBeHidden();
	});
});

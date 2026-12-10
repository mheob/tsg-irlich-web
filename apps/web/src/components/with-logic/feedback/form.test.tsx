import { within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createLinearIssue } from '@/actions/create-linear-issue';

import type { RenderWithUserResult } from '../../../../test-utils/render';
import { renderWithUser } from '../../../../test-utils/render';
import { danglingIdReferences, hydrate, renderOnServer } from '../../../../test-utils/ssr';
import { FeedbackForm } from './form';

// `feedback/form.tsx` imports `createLinearIssue` and calls it directly (wrapped in `settle()`),
// the same way `contact-form.tsx` calls `sendContactForm` — so the boundary to mock is the action
// module itself, not `next-safe-action`'s `useAction`.
vi.mock(import('@/actions/create-linear-issue'), () => ({ createLinearIssue: vi.fn() }));

// `vi.mocked` only needs the reference to the mock function object; it is never invoked as a bare,
// unbound `this`-dependent call.
const mockedCreateLinearIssue = vi.mocked(createLinearIssue);

const VALID_TITLE = 'Die Suche funktioniert nicht mehr richtig';
const VALID_DESCRIPTION = 'Beim Klicken auf den Suchbutton passiert überhaupt nichts mehr.';

function renderForm() {
	return renderWithUser(<FeedbackForm />);
}

/**
 * The privacy checkbox the way a user reaches it: the `role="checkbox"` element, named through the
 * `aria-labelledby` `PrivacyField` wires up. `privacyCheckbox(getByRole)` resolves
 * the `aria-hidden` input Base UI keeps for form submission instead — a node neither a pointer nor
 * assistive technology ever touches.
 *
 * @param getByRole - The render result's `getByRole` query.
 * @returns The checkbox element.
 */
function privacyCheckbox(getByRole: RenderWithUserResult['getByRole']): HTMLElement {
	return getByRole('checkbox', { name: /^Ich akzeptiere die Datenschutzbestimmungen/u });
}

/**
 * Fills a text field the way a user pasting into it would: a click to focus it, then the whole
 * value as one `paste`. None of the form's text fields reacts to single keystrokes, so
 * react-hook-form ends up with the same value `user.type` would leave. `user.type` dispatches
 * several events per character instead, each wrapped in `act()` and followed by a timer tick; for
 * the 104 characters of title and description that was most of a test's runtime, and under V8
 * coverage in a busy parallel run it pushed three of these tests past the 5 s timeout.
 *
 * @param user - The render result's `user`.
 * @param field - The text field to fill.
 * @param text - The value to paste.
 */
async function fillIn(
	user: RenderWithUserResult['user'],
	field: HTMLElement,
	text: string,
): Promise<void> {
	await user.click(field);
	await user.paste(text);
}

describe('the feedback form', () => {
	afterEach(() => {
		mockedCreateLinearIssue.mockReset();
	});

	// The form is the only section of `/kontakt/feedback`, right below the hero's h1.
	it('heads the form with an h2', () => {
		const { getByRole } = renderForm();

		expect(
			getByRole('heading', { level: 2, name: 'Gib uns dein Feedback zur neuen Webseite' }),
		).not.toBeNull();
	});

	it('names the privacy checkbox with the text standing next to it', () => {
		const { getByRole, getByText } = renderForm();

		const description = getByText(/^Ich akzeptiere die Datenschutzbestimmungen/u);

		expect(privacyCheckbox(getByRole).getAttribute('aria-labelledby')).toBe(description.id);
	});

	it('shows the schema validation messages on an empty submission and never calls the action', async () => {
		const { findByText, getByRole, getByText, user } = renderForm();

		await user.click(getByRole('button', { name: 'Feedback senden' }));

		await expect(
			findByText('Der Titel muss mindestens 5 Zeichen lang sein'),
		).resolves.not.toBeNull();
		expect(getByText('Die Beschreibung muss mindestens 20 Zeichen lang sein')).not.toBeNull();
		expect(getByText('Bitte akzeptiere die Datenschutzbestimmungen')).not.toBeNull();
		expect(mockedCreateLinearIssue).not.toHaveBeenCalled();
	});

	it('shows the browser, operating system and device fields by default, since the feedback type defaults to a bug report', () => {
		const { getByRole, queryByLabelText } = renderForm();

		// Base UI's toggle group reports its pressed item with `aria-pressed`, not the `aria-checked`
		// of Radix's `type="single"` radio group.
		expect(getByRole('button', { name: 'Fehlermeldung' }).getAttribute('aria-pressed')).toBe(
			'true',
		);
		expect(queryByLabelText('Browser')).not.toBeNull();
		expect(queryByLabelText('Betriebssystem')).not.toBeNull();
		expect(queryByLabelText(/^Gerät/u)).not.toBeNull();
	});

	it('hides the browser, operating system and device fields once the feedback type is switched away from a bug report', async () => {
		const { getByRole, queryByLabelText, user } = renderForm();

		await user.click(getByRole('button', { name: 'Verbesserungsvorschlag' }));

		expect(queryByLabelText('Browser')).toBeNull();
		expect(queryByLabelText('Betriebssystem')).toBeNull();
		expect(queryByLabelText(/^Gerät/u)).toBeNull();
	});

	it('shows the browser, operating system and device fields again once the feedback type is switched back to a bug report', async () => {
		const { getByRole, queryByLabelText, user } = renderForm();

		await user.click(getByRole('button', { name: 'Verbesserungsvorschlag' }));
		await user.click(getByRole('button', { name: 'Fehlermeldung' }));

		expect(queryByLabelText('Browser')).not.toBeNull();
		expect(queryByLabelText('Betriebssystem')).not.toBeNull();
		expect(queryByLabelText(/^Gerät/u)).not.toBeNull();
	});

	// The longest walk through the form: two text fields, two Base UI selects, the e-mail field, the
	// checkbox and the submit button. Opening a select costs a floating-ui layout pass over jsdom's
	// `getComputedStyle`, so the selects take most of the time. The case runs in about 0.6 s on its
	// own and up to six times that in a full coverage run with every worker busy, which leaves the
	// default 5 s too little headroom. A hang still fails it, only later.
	it('calls the action exactly once with the whole payload on a valid submission and shows the confirmation', async () => {
		mockedCreateLinearIssue.mockResolvedValue({
			data: { issueId: 'issue-1', issueIdentifier: 'TSG-42' },
		});
		const { findByRole, getByLabelText, getByRole, user } = renderForm();

		await fillIn(user, getByLabelText('Titel'), VALID_TITLE);
		await fillIn(user, getByLabelText('Beschreibung'), VALID_DESCRIPTION);

		await user.click(getByLabelText('Browser'));
		await user.click(await findByRole('option', { name: 'Firefox' }));

		await user.click(getByLabelText('Betriebssystem'));
		await user.click(await findByRole('option', { name: 'macOS' }));

		await fillIn(user, getByLabelText(/^E-Mail/u), 'max@mustermann.de');
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Feedback senden' }));

		await findByRole('heading', { name: 'Vielen Dank!' });
		const alert = getByRole('alert');

		expect(alert.textContent).toContain('Deine Ticketnummer für Nachfragen lautet: TSG-42.');

		expect(mockedCreateLinearIssue).toHaveBeenCalledExactlyOnceWith({
			browser: 'firefox',
			description: VALID_DESCRIPTION,
			device: undefined,
			email: 'max@mustermann.de',
			operationSystem: 'macos',
			privacy: true,
			screenshotUrls: undefined,
			title: VALID_TITLE,
			type: 'bug',
		});
	}, 15_000);

	it("renders the action's server error to the user", async () => {
		mockedCreateLinearIssue.mockResolvedValue({ serverError: 'Der Server hat ein Problem.' });
		const { findByRole, findByText, getByLabelText, getByRole, user } = renderForm();

		await fillIn(user, getByLabelText('Titel'), VALID_TITLE);
		await fillIn(user, getByLabelText('Beschreibung'), VALID_DESCRIPTION);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Feedback senden' }));

		await findByRole('heading', { name: 'Fehler' });

		await expect(findByText('Der Server hat ein Problem.')).resolves.not.toBeNull();
	});

	it('disables submission while the action is pending', async () => {
		const deferred = Promise.withResolvers<Awaited<ReturnType<typeof createLinearIssue>>>();
		mockedCreateLinearIssue.mockReturnValue(deferred.promise);
		const { findByRole, getByLabelText, getByRole, user } = renderForm();

		await fillIn(user, getByLabelText('Titel'), VALID_TITLE);
		await fillIn(user, getByLabelText('Beschreibung'), VALID_DESCRIPTION);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Feedback senden' }));

		const pendingButton = await findByRole('button', { name: 'Wird gesendet...' });

		expect(pendingButton.hasAttribute('disabled')).toBe(true);

		// Resolved with a server error rather than success, so the form (and its submit button)
		// stays mounted afterwards instead of being replaced by the success view.
		deferred.resolve({ serverError: 'Der Server hat ein Problem.' });

		const enabledButton = await findByRole('button', { name: 'Feedback senden' });

		expect(enabledButton.hasAttribute('disabled')).toBe(false);
	});

	it('lets the browser fill in the email address', () => {
		const { getByRole } = renderForm();

		const email = getByRole('textbox', { name: 'E-Mail (optional)' });

		expect(email.getAttribute('autocomplete')).toBe('email');
		expect(email.getAttribute('type')).toBe('email');
	});

	it('tells assistive technology which fields are required', () => {
		const { getByRole } = renderForm();

		expect(getByRole('textbox', { name: 'Titel' }).getAttribute('aria-required')).toBe('true');
		expect(getByRole('textbox', { name: 'Beschreibung' }).getAttribute('aria-required')).toBe(
			'true',
		);
		expect(privacyCheckbox(getByRole).getAttribute('aria-required')).toBe('true');
		expect(
			getByRole('textbox', { name: 'E-Mail (optional)' }).getAttribute('aria-required'),
		).toBeNull();
	});

	it('describes a field only with descriptions that are on the page', async () => {
		const { findByText, getByRole, user } = renderForm();
		const title = getByRole('textbox', { name: 'Titel' });

		expect(title.getAttribute('aria-describedby')).toBeNull();
		expect(
			getByRole('textbox', {
				description: 'Falls wir Rückfragen haben oder dich über den Status informieren sollen.',
				name: 'E-Mail (optional)',
			}),
		).not.toBeNull();

		await user.click(getByRole('button', { name: 'Feedback senden' }));
		await findByText('Der Titel muss mindestens 5 Zeichen lang sein');

		expect(
			getByRole('textbox', {
				description: 'Der Titel muss mindestens 5 Zeichen lang sein',
				name: 'Titel',
			}),
		).toBe(title);

		for (const field of [
			title,
			getByRole('textbox', { name: 'Beschreibung' }),
			getByRole('textbox', { name: 'E-Mail (optional)' }),
			privacyCheckbox(getByRole),
		]) {
			expect(danglingIdReferences(field)).toStrictEqual([]);
		}
	});

	// A submission before hydration would otherwise go out as the browser's default, a GET with
	// the title, the description and the address in the URL.
	it('posts the form, never sending the entries in the URL', () => {
		const { getByRole } = renderForm();

		expect(getByRole('button', { name: 'Feedback senden' }).closest('form')?.method).toBe('post');
	});

	it('only lets the form be sent once it is hydrated', () => {
		const form = <FeedbackForm />;
		const container = renderOnServer(form);
		const submit = () => within(container).getByRole('button', { name: 'Feedback senden' });

		expect(submit().hasAttribute('disabled')).toBe(true);

		const root = hydrate(container, form);

		expect(root.onRecoverableError).not.toHaveBeenCalled();
		expect(submit().hasAttribute('disabled')).toBe(false);

		root.unmount();
	});
});

import { act, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { sendContactForm } from '@/actions/send-contact-form';

import type { RenderWithUserResult } from '../../../test-utils/render';
import { renderWithUser } from '../../../test-utils/render';
import { danglingIdReferences, hydrate, renderOnServer } from '../../../test-utils/ssr';
import { ContactForm } from './contact-form';

// `contact-form.tsx` imports `sendContactForm` and calls it directly (wrapped in `settle()`), it
// does not go through `next-safe-action`'s `useAction` hook — so the boundary to mock is the
// action module itself, the same way `send-contact-form.test.ts` mocks `@/lib/resend`.
vi.mock(import('@/actions/send-contact-form'), () => ({ sendContactForm: vi.fn() }));

// `vi.mocked` only needs the reference to the mock function object; it is never invoked as a bare,
// unbound `this`-dependent call.
const mockedSendContactForm = vi.mocked(sendContactForm);

const VALID_MESSAGE = 'Dies ist eine ausführliche Testnachricht für das Kontaktformular.';

const CONTACT_IMAGES = [
	{ alt: 'Spielerin am Telefon', src: 'https://cdn.sanity.io/contact-1.webp' },
	{ alt: 'Mannschaftsfoto', src: 'https://cdn.sanity.io/contact-2.webp' },
	{ alt: 'PR-Team bei der Arbeit', src: 'https://cdn.sanity.io/contact-3.webp' },
];

// The receivers the contact page offers, as its query projects them: a key and a name, no address.
const RECEIVERS = [
	{ _key: 'general', name: 'Allgemeine Anfrage' },
	{ _key: 'football', name: 'Trainerteam Fußball' },
];

function renderForm(images: Parameters<typeof ContactForm>[0]['images'] = CONTACT_IMAGES) {
	return renderWithUser(<ContactForm images={images} />);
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

describe('the contact form', () => {
	afterEach(() => {
		mockedSendContactForm.mockReset();
	});

	it('shows the three images next to the form', () => {
		const { getAllByRole } = renderForm();

		expect(getAllByRole('img').map((image) => image.getAttribute('alt'))).toStrictEqual([
			'Spielerin am Telefon',
			'Mannschaftsfoto',
			'PR-Team bei der Arbeit',
		]);
	});

	it('leaves out an image without a file and keeps the others in place', () => {
		const { getAllByRole } = renderForm([CONTACT_IMAGES[0], undefined, CONTACT_IMAGES[2]]);

		expect(getAllByRole('img').map((image) => image.getAttribute('src'))).toStrictEqual([
			'https://cdn.sanity.io/contact-1.webp',
			'https://cdn.sanity.io/contact-3.webp',
		]);
	});

	it('heads the form with its title', () => {
		const { getByRole } = renderForm();

		expect(getByRole('heading', { level: 2, name: 'Kontaktiere uns' })).not.toBeNull();
	});

	it('shows its title as plain text on a page whose h1 already reads the same', () => {
		const { getAllByText, queryByRole } = renderWithUser(
			<ContactForm images={CONTACT_IMAGES} isTitleHeading={false} />,
		);

		expect(queryByRole('heading', { name: 'Kontaktiere uns' })).toBeNull();
		// The title stays on screen; the other match is the submit button.
		expect(getAllByText('Kontaktiere uns')).toHaveLength(2);
	});

	it('names the privacy checkbox with the text standing next to it', () => {
		const { getByRole, getByText } = renderForm();

		const description = getByText(/^Ich akzeptiere die Datenschutzbestimmungen/u);

		expect(privacyCheckbox(getByRole).getAttribute('aria-labelledby')).toBe(description.id);
	});

	it('describes the message field with where to leave a phone number for a callback', () => {
		const { getByRole } = renderForm();

		expect(
			getByRole('textbox', {
				description:
					'Wenn du einen Rückruf wünschst, schreib uns deine Telefonnummer in die Nachricht.',
				name: 'Nachricht',
			}),
		).not.toBeNull();
	});

	it('opens the message placeholder with a grammatical greeting', () => {
		const { getByRole } = renderForm();

		expect(getByRole('textbox', { name: 'Nachricht' }).getAttribute('placeholder')).toBe(
			'Hallo liebes Team von der TSG Irlich! Ich wende mich mit folgendem Anliegen an euch...',
		);
	});

	it('shows the schema validation messages on an empty submission and never calls the action', async () => {
		const { findByText, getByRole, getByText, user } = renderForm();

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		await expect(
			findByText('Der Name muss mindestens 2 Zeichen lang sein.'),
		).resolves.not.toBeNull();
		expect(getByText('Die E-Mail Adresse ist ungültig.')).not.toBeNull();
		expect(getByText('Die Nachricht muss mindestens 32 Zeichen lang sein.')).not.toBeNull();
		expect(getByText('Bitte akzeptiere die Datenschutzbestimmungen')).not.toBeNull();
		expect(mockedSendContactForm).not.toHaveBeenCalled();
	});

	it('calls the action exactly once with the parsed values on a valid submission', async () => {
		mockedSendContactForm.mockResolvedValue({});
		const { findByRole, getByLabelText, getByRole, user } = renderForm();

		await user.type(getByLabelText('Name'), 'Max Mustermann');
		await user.type(getByLabelText('E-Mail'), 'max@mustermann.de');
		await user.type(getByLabelText('Nachricht'), VALID_MESSAGE);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		// The success `Alert` (see `error-alert.tsx`/`success-alert.tsx`) carries `role="alert"` but
		// no `aria-labelledby`, so it has no accessible *name* of its own even though its `AlertTitle`
		// is visibly "Vielen Dank!" — querying the heading is what actually resolves.
		await findByRole('heading', { name: 'Vielen Dank!' });

		expect(mockedSendContactForm).toHaveBeenCalledExactlyOnceWith({
			email: 'max@mustermann.de',
			message: VALID_MESSAGE,
			name: 'Max Mustermann',
			privacy: true,
			receiver: undefined,
		});
	});

	it("renders the action's server error to the user", async () => {
		mockedSendContactForm.mockResolvedValue({ serverError: 'Der Server hat ein Problem.' });
		const { findByRole, findByText, getByLabelText, getByRole, user } = renderForm();

		await user.type(getByLabelText('Name'), 'Max Mustermann');
		await user.type(getByLabelText('E-Mail'), 'max@mustermann.de');
		await user.type(getByLabelText('Nachricht'), VALID_MESSAGE);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		await findByRole('heading', { name: 'Fehler' });

		await expect(findByText('Der Server hat ein Problem.')).resolves.not.toBeNull();
	});

	it('renders the confirmation and clears the fields on success', async () => {
		mockedSendContactForm.mockResolvedValue({});
		const { findByRole, getByLabelText, getByRole, user } = renderForm();

		await user.type(getByLabelText('Name'), 'Max Mustermann');
		await user.type(getByLabelText('E-Mail'), 'max@mustermann.de');
		await user.type(getByLabelText('Nachricht'), VALID_MESSAGE);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		await findByRole('heading', { name: 'Vielen Dank!' });

		await user.click(getByRole('button', { name: 'Erneute Anfrage stellen' }));

		expect((getByLabelText('Name') as HTMLInputElement).value).toBe('');
		expect((getByLabelText('E-Mail') as HTMLInputElement).value).toBe('');
		expect((getByLabelText('Nachricht') as HTMLTextAreaElement).value).toBe('');
		// Base UI's checkbox puts the label's `id` on its hidden native input, so this is that input
		// rather than the `role="checkbox"` element Radix exposed.
		expect(privacyCheckbox(getByRole).getAttribute('aria-checked')).toBe('false');
	});

	it('disables submission while the action is pending', async () => {
		const deferred = Promise.withResolvers<Awaited<ReturnType<typeof sendContactForm>>>();
		mockedSendContactForm.mockReturnValue(deferred.promise);
		const { findByRole, getByLabelText, getByRole, user } = renderForm();

		await user.type(getByLabelText('Name'), 'Max Mustermann');
		await user.type(getByLabelText('E-Mail'), 'max@mustermann.de');
		await user.type(getByLabelText('Nachricht'), VALID_MESSAGE);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		const pendingButton = await findByRole('button', { name: 'Wird gesendet...' });

		expect(pendingButton.hasAttribute('disabled')).toBe(true);

		// Resolved with a server error rather than success, so the form (and its submit button)
		// stays mounted afterwards instead of being replaced by the success view — the pending state
		// is a property of the form, not of the success confirmation.
		deferred.resolve({ serverError: 'Der Server hat ein Problem.' });

		const enabledButton = await findByRole('button', { name: 'Kontaktiere uns' });

		expect(enabledButton.hasAttribute('disabled')).toBe(false);
	});

	it('submits the key of the chosen receiver, never its address', async () => {
		mockedSendContactForm.mockResolvedValue({});
		const { findByRole, getByLabelText, getByRole, user } = renderWithUser(
			<ContactForm images={CONTACT_IMAGES} receiver={RECEIVERS} />,
		);

		await user.click(getByRole('combobox', { name: 'Empfänger' }));
		await user.click(await findByRole('option', { name: 'Trainerteam Fußball' }));
		await user.type(getByLabelText('Name'), 'Max Mustermann');
		await user.type(getByLabelText('E-Mail'), 'max@mustermann.de');
		await user.type(getByLabelText('Nachricht'), VALID_MESSAGE);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		await findByRole('heading', { name: 'Vielen Dank!' });

		expect(mockedSendContactForm).toHaveBeenCalledExactlyOnceWith({
			email: 'max@mustermann.de',
			message: VALID_MESSAGE,
			name: 'Max Mustermann',
			privacy: true,
			receiver: 'football',
		});
	});

	it('insists on a receiver while the form offers a choice', async () => {
		const { findByText, getByLabelText, getByRole, user } = renderWithUser(
			<ContactForm images={CONTACT_IMAGES} receiver={RECEIVERS} />,
		);

		await user.type(getByLabelText('Name'), 'Max Mustermann');
		await user.type(getByLabelText('E-Mail'), 'max@mustermann.de');
		await user.type(getByLabelText('Nachricht'), VALID_MESSAGE);
		await user.click(privacyCheckbox(getByRole));

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		await expect(findByText('Kein Empfänger ausgewählt.')).resolves.not.toBeNull();
		expect(mockedSendContactForm).not.toHaveBeenCalled();
	});

	// `Select.Root` renders no element of its own, so the error wiring has to reach the trigger.
	it('marks the receiver select as invalid and describes it with the error', async () => {
		const { findByText, getByRole, user } = renderWithUser(
			<ContactForm images={CONTACT_IMAGES} receiver={RECEIVERS} />,
		);

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));
		await findByText('Kein Empfänger ausgewählt.');

		const select = getByRole('combobox', {
			description: 'Kein Empfänger ausgewählt.',
			name: 'Empfänger',
		});

		expect(select.getAttribute('aria-invalid')).toBe('true');
	});

	it('lets the browser fill in the name and the email address', () => {
		const { getByRole } = renderForm();

		const name = getByRole('textbox', { name: 'Name' });
		const email = getByRole('textbox', { name: 'E-Mail' });

		expect(name.getAttribute('autocomplete')).toBe('name');
		expect(email.getAttribute('autocomplete')).toBe('email');
		expect(email.getAttribute('type')).toBe('email');
	});

	it('tells assistive technology that every field is required', () => {
		const { getByRole } = renderWithUser(
			<ContactForm images={CONTACT_IMAGES} receiver={RECEIVERS} />,
		);

		const fields = [
			getByRole('textbox', { name: 'Name' }),
			getByRole('textbox', { name: 'E-Mail' }),
			getByRole('combobox', { name: 'Empfänger' }),
			getByRole('textbox', { name: 'Nachricht' }),
			privacyCheckbox(getByRole),
		];

		expect(fields.map((field) => field.getAttribute('aria-required'))).toStrictEqual(
			Array.from({ length: fields.length }, () => 'true'),
		);
	});

	it('describes a field only with descriptions that are on the page', async () => {
		const { findByText, getByRole, user } = renderForm();
		const name = getByRole('textbox', { name: 'Name' });

		expect(name.getAttribute('aria-describedby')).toBeNull();

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));
		await findByText('Der Name muss mindestens 2 Zeichen lang sein.');

		expect(
			getByRole('textbox', {
				description: 'Der Name muss mindestens 2 Zeichen lang sein.',
				name: 'Name',
			}),
		).toBe(name);

		for (const field of [
			name,
			getByRole('textbox', { name: 'Nachricht' }),
			privacyCheckbox(getByRole),
		]) {
			expect(danglingIdReferences(field)).toStrictEqual([]);
		}
	});

	it('marks an empty field as invalid once the form was submitted', async () => {
		const { findByText, getByRole, user } = renderForm();

		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));
		await findByText('Der Name muss mindestens 2 Zeichen lang sein.');

		expect(getByRole('textbox', { name: 'Name' }).getAttribute('aria-invalid')).toBe('true');
	});

	// A submission before hydration would otherwise go out as the browser's default, a GET with
	// name, address and message in the URL, and from there into the history and the server logs.
	it('posts the form, never sending the entries in the URL', () => {
		const { getByRole } = renderForm();

		expect(getByRole('button', { name: 'Kontaktiere uns' }).closest('form')?.method).toBe('post');
	});

	it('only lets the form be sent once it is hydrated', () => {
		const form = <ContactForm images={CONTACT_IMAGES} receiver={RECEIVERS} />;
		const container = renderOnServer(form);
		const submit = () => within(container).getByRole('button', { name: 'Kontaktiere uns' });

		expect(submit().hasAttribute('disabled')).toBe(true);

		const root = hydrate(container, form);

		expect(root.onRecoverableError).not.toHaveBeenCalled();
		expect(submit().hasAttribute('disabled')).toBe(false);

		root.unmount();
	});
});

describe('the contact form after the trial button of a group page', () => {
	// The groups the contact page hands the form: a path and a title, no address.
	const TRIAL_GROUPS = [
		{ path: 'fussball/1-mannschaft', title: '1. Mannschaft' },
		{ path: 'tanzen/little-diamonds', title: 'Little Diamonds' },
	];

	function renderTrialForm(trialMessage?: string) {
		return renderWithUser(
			<ContactForm
				images={CONTACT_IMAGES}
				receiver={RECEIVERS}
				trialGroups={TRIAL_GROUPS}
				trialMessage={trialMessage}
			/>,
		);
	}

	beforeEach(() => {
		globalThis.history.replaceState(null, '', '/kontakt?gruppe=tanzen/little-diamonds');
	});

	afterEach(() => {
		mockedSendContactForm.mockReset();
		globalThis.history.replaceState(null, '', '/');
	});

	it('carries the anchor the trial button jumps to', () => {
		const { container } = renderTrialForm();

		expect(container.querySelector('section')?.id).toBe('kontaktformular');
	});

	it('preselects the group of the address as receiver', async () => {
		const { findByRole } = renderTrialForm();

		const select = await findByRole('combobox', { name: 'Empfänger' });

		expect(select.textContent).toContain('Little Diamonds');
	});

	it('starts the message with the default text of a trial request', async () => {
		const { findByDisplayValue } = renderTrialForm();

		await expect(
			findByDisplayValue('Hallo, ich möchte gern ein Probetraining machen.'),
		).resolves.not.toBeNull();
	});

	it('starts the message with the text the editors set', async () => {
		const { findByDisplayValue } = renderTrialForm('Hallo, wann darf ich vorbeikommen?');

		await expect(findByDisplayValue('Hallo, wann darf ich vorbeikommen?')).resolves.not.toBeNull();
	});

	it('submits the path of the group, never an address', async () => {
		mockedSendContactForm.mockResolvedValue({});
		const { findByDisplayValue, findByRole, getByLabelText, getByRole, user } = renderTrialForm(
			'Hallo, ich möchte gern ein Probetraining bei euch machen.',
		);

		await findByDisplayValue('Hallo, ich möchte gern ein Probetraining bei euch machen.');
		await user.type(getByLabelText('Name'), 'Max Mustermann');
		await user.type(getByLabelText('E-Mail'), 'max@mustermann.de');
		await user.click(privacyCheckbox(getByRole));
		await user.click(getByRole('button', { name: 'Kontaktiere uns' }));

		await findByRole('heading', { name: 'Vielen Dank!' });

		expect(mockedSendContactForm).toHaveBeenCalledExactlyOnceWith({
			email: 'max@mustermann.de',
			message: 'Hallo, ich möchte gern ein Probetraining bei euch machen.',
			name: 'Max Mustermann',
			privacy: true,
			receiver: 'gruppe:tanzen/little-diamonds',
		});
	});

	it('offers the group next to the receivers of the contact page', async () => {
		const { findByRole, getByRole, user } = renderTrialForm();

		await user.click(getByRole('combobox', { name: 'Empfänger' }));
		const listbox = await findByRole('listbox');

		expect(within(listbox).getAllByRole('option')).toHaveLength(RECEIVERS.length + 1);
		expect(getByRole('option', { name: 'Little Diamonds' })).not.toBeNull();
		expect(getByRole('option', { name: 'Allgemeine Anfrage' })).not.toBeNull();
	});

	it('changes nothing for a path no group has', async () => {
		globalThis.history.replaceState(null, '', '/kontakt?gruppe=tanzen/gibt-es-nicht');
		const { findByRole, getByLabelText, getByRole, queryByRole, user } = renderTrialForm();

		expect((getByLabelText('Nachricht') as HTMLTextAreaElement).value).toBe('');

		await user.click(getByRole('combobox', { name: 'Empfänger' }));
		await findByRole('option', { name: 'Allgemeine Anfrage' });

		expect(queryByRole('option', { name: 'Little Diamonds' })).toBeNull();
	});

	it('keeps a message the visitor already wrote', async () => {
		globalThis.history.replaceState(null, '', '/kontakt');
		const { findByRole, getByLabelText, user } = renderTrialForm();

		await user.type(getByLabelText('Nachricht'), VALID_MESSAGE);
		act(() => {
			globalThis.history.replaceState(null, '', '/kontakt?gruppe=tanzen/little-diamonds');
			globalThis.dispatchEvent(new PopStateEvent('popstate'));
		});

		const select = await findByRole('combobox', { name: 'Empfänger' });

		expect(select.textContent).toContain('Little Diamonds');
		expect((getByLabelText('Nachricht') as HTMLTextAreaElement).value).toBe(VALID_MESSAGE);
	});
});

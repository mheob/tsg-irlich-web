import { checkBotId } from 'botid/server';
import type { Resend } from 'resend';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { ContactForwardEmail } from '@tsgi-web/email';

import type * as sendContactFormModule from '@/actions/send-contact-form';
import { resend } from '@/lib/resend';
import type { client } from '@/lib/sanity/client';
import {
	contactReceiversQuery,
	trialGroupReceiversQuery,
} from '@/lib/sanity/queries/pages/contact';
import type { ContactFormData } from '@/lib/validations/contact-form';

import { BOT_VERDICT } from '../../test-utils/botid';
import { loadWithEnv } from '../../test-utils/env';
import { clientFetchMock } from '../../test-utils/sanity-client-mock';

type SendContactFormModule = typeof sendContactFormModule;

// The action asks BotID first. Every request is human unless a case says otherwise.
vi.mock(import('botid/server'), async () => {
	const { HUMAN_VERDICT } = await import('../../test-utils/botid');
	return { checkBotId: vi.fn<typeof checkBotId>().mockResolvedValue(HUMAN_VERDICT) };
});

const mockedCheckBotId = vi.mocked(checkBotId);

// `sendContactForm` calls `resend.emails.send` (see `src/lib/resend.ts`) directly, so the whole
// module is replaced with a fake `Resend` instance whose `emails.send` is a spy. This sidesteps
// `resend.ts`'s own `env('RESEND_API_KEY')` call at import time, so no `RESEND_API_KEY` stub is
// needed. The cast is necessary because the real `Resend` class carries many more readonly
// properties (`apiKeys`, `batch`, `contacts`, ...) that this fake never implements.
vi.mock(import('@/lib/resend'), () => ({
	resend: { emails: { send: vi.fn() } } as unknown as Resend,
}));

// `vi.mocked` only needs the reference to the mock function object; it is never invoked as a bare,
// unbound `this`-dependent call.
// oxlint-disable-next-line typescript/unbound-method
const mockedSend = vi.mocked(resend.emails.send);

// The action builds its email by calling `ContactForwardEmail({...})` directly (not as JSX), so
// mocking it turns that call's arguments into the observable "props handed to react" the task
// brief asks for — the value `react:` receives is otherwise just the fully rendered element tree,
// which does not expose the props it was built from.
vi.mock(import('@tsgi-web/email'), () => ({ ContactForwardEmail: vi.fn() }));

const mockedContactForwardEmail = vi.mocked(ContactForwardEmail);

// The action looks the receiver's address up in the contact page instead of trusting the client
// (WEB-410), so the receiver list it reads is the one thing it needs from Sanity.
vi.mock(import('@/lib/sanity/client'), () => ({
	client: { fetch: vi.fn() } as unknown as typeof client,
}));

const mockedFetch = clientFetchMock();

// The receiver list of the contact page as `contactReceiversQuery` returns it. The keys stand in
// for Sanity's generated `_key`s, which is all the form ever submits.
const RECEIVERS = [
	{ _key: 'general', email: 'info@tsg-irlich.de', name: 'Allgemeine Anfrage' },
	{ _key: 'football', email: 'trainer@tsg-irlich.de', name: 'Trainerteam Fußball' },
];

// A stand-in for whatever `ContactForwardEmail(...)` returns, so the full-payload assertion below
// can compare `react` against a known value instead of describing a rendered element tree.
const CONTACT_FORWARD_EMAIL_STUB = 'contact-forward-email-stub' as unknown as ReturnType<
	typeof ContactForwardEmail
>;

// `next-safe-action`'s default `handleServerError` (see `create-linear-issue.test.ts` for the full
// citation) masks every thrown `Error` behind this fixed message in the envelope, logging the real
// message first via `console.error('Action error:', e.message)`.
const GENERIC_SERVER_ERROR = 'Something went wrong while executing the operation.';

// What the action answers for a receiver key the contact page does not list.
const UNKNOWN_RECEIVER = {
	validationErrors: { receiver: { _errors: ['Unbekannter Empfänger.'] } },
};

const MESSAGE = 'Dies ist eine ausführliche Testnachricht für das Kontaktformular.';

function validContactInput(overrides: Partial<ContactFormData> = {}): ContactFormData {
	return {
		email: 'sender@example.com',
		message: MESSAGE,
		name: 'Max Mustermann',
		privacy: true,
		...overrides,
	};
}

function mockSendSuccess(): void {
	mockedSend.mockResolvedValue({
		data: { id: 'email-id-1' },
		error: null,
		headers: null,
	});
}

describe('turning bots away', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		mockedSend.mockReset();
		mockedFetch.mockReset();
	});

	it('sends nothing and looks no receiver up for a request BotID flags as a bot', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockReturnValue();
		mockedCheckBotId.mockResolvedValueOnce(BOT_VERDICT);
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(validContactInput({ receiver: 'football' }));

		expect(result).toStrictEqual({ serverError: GENERIC_SERVER_ERROR });
		expect(errorSpy).toHaveBeenCalledWith('Action error:', 'Bot detected');
		expect(mockedFetch).not.toHaveBeenCalled();
		expect(mockedSend).not.toHaveBeenCalled();
	});
});

describe('choosing the email recipient', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		mockedSend.mockReset();
		mockedContactForwardEmail.mockReset();
		mockedFetch.mockReset();
	});

	it('sends to the address the receiver key stands for in production', async () => {
		mockSendSuccess();
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		await sendContactForm(validContactInput({ receiver: 'football' }));

		expect(mockedSend.mock.calls[0][0].to).toBe('trainer@tsg-irlich.de');
	});

	it('reads the receivers from the published contact page, cached under its type', async () => {
		mockSendSuccess();
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		await sendContactForm(validContactInput({ receiver: 'football' }));

		// The `contact` tag is what the revalidation webhook expires (`revalidateTag(body._type)`), so
		// a receiver an editor removes stops working as soon as the change is published.
		expect(mockedFetch).toHaveBeenCalledExactlyOnceWith(
			contactReceiversQuery,
			{},
			{ next: { revalidate: 3600, tags: ['contact'] }, perspective: 'published' },
		);
	});

	it('falls back to info@tsg-irlich.de in production without a receiver', async () => {
		mockSendSuccess();
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		await sendContactForm(validContactInput());

		expect(mockedSend.mock.calls[0][0].to).toBe('info@tsg-irlich.de');
		expect(mockedFetch).not.toHaveBeenCalled();
	});

	it('forces it@tsg-irlich.de outside production even when a receiver is given', async () => {
		mockSendSuccess();
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'development' },
		);

		await sendContactForm(validContactInput({ receiver: 'football' }));

		expect(mockedSend.mock.calls[0][0].to).toBe('it@tsg-irlich.de');
	});
});

describe('refusing a receiver the contact page does not list', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		mockedSend.mockReset();
		mockedContactForwardEmail.mockReset();
		mockedFetch.mockReset();
	});

	it('refuses an unknown receiver key without sending anything', async () => {
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(validContactInput({ receiver: 'deleted-receiver' }));

		expect(result).toStrictEqual(UNKNOWN_RECEIVER);
		expect(mockedSend).not.toHaveBeenCalled();
	});

	it('refuses an email address handed in as the receiver key', async () => {
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(validContactInput({ receiver: 'victim@example.com' }));

		expect(result).toStrictEqual(UNKNOWN_RECEIVER);
		expect(mockedSend).not.toHaveBeenCalled();
	});

	it('refuses a key that only matches a receiver address, not its key', async () => {
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(validContactInput({ receiver: 'trainer@tsg-irlich.de' }));

		expect(result).toStrictEqual(UNKNOWN_RECEIVER);
		expect(mockedSend).not.toHaveBeenCalled();
	});

	it('refuses every receiver key while the contact page is missing', async () => {
		mockedFetch.mockResolvedValue(null);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(validContactInput({ receiver: 'football' }));

		expect(result).toStrictEqual(UNKNOWN_RECEIVER);
		expect(mockedSend).not.toHaveBeenCalled();
	});

	it('refuses the address object the form used to submit, before asking Sanity', async () => {
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(
			validContactInput({
				// A request built by hand, past the form's types: the shape the form used to submit.
				receiver: { email: 'victim@example.com', label: 'Vorstand' } as unknown as string,
			}),
		);

		expect(result).toStrictEqual({
			validationErrors: { receiver: { _errors: ['Kein Empfänger ausgewählt.'] } },
		});
		expect(mockedFetch).not.toHaveBeenCalled();
		expect(mockedSend).not.toHaveBeenCalled();
	});
});

describe('sending a trial request to its group', () => {
	// The groups as `trialGroupReceiversQuery` returns them.
	const GROUPS = [
		{ email: 'herren@tsg-irlich.de', name: 'Herren', path: 'fussball/herren' },
		{
			email: 'little-diamonds@tsg-irlich.de',
			name: 'Little Diamonds',
			path: 'tanzen/little-diamonds',
		},
	];

	afterEach(() => {
		vi.restoreAllMocks();
		mockedSend.mockReset();
		mockedContactForwardEmail.mockReset();
		mockedFetch.mockReset();
	});

	it('sends to the address of the group the path names in production', async () => {
		mockSendSuccess();
		mockedFetch.mockResolvedValue(GROUPS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		await sendContactForm(validContactInput({ receiver: 'gruppe:tanzen/little-diamonds' }));

		expect(mockedSend.mock.calls[0][0].to).toBe('little-diamonds@tsg-irlich.de');
		expect(mockedContactForwardEmail.mock.calls[0][0].receiver).toBe('Little Diamonds');
	});

	// One cached list for every path: a lookup per submitted path would give every made-up path a
	// request to Sanity and an entry in the data cache of its own.
	it('reads the published groups as one list, cached under the types that change a path or address', async () => {
		mockSendSuccess();
		mockedFetch.mockResolvedValue(GROUPS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		await sendContactForm(validContactInput({ receiver: 'gruppe:tanzen/little-diamonds' }));

		expect(mockedFetch).toHaveBeenCalledExactlyOnceWith(
			trialGroupReceiversQuery,
			{},
			{ next: { revalidate: 3600, tags: ['group', 'department'] }, perspective: 'published' },
		);
	});

	it('refuses a path no published group has, without sending anything', async () => {
		mockedFetch.mockResolvedValue(GROUPS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(validContactInput({ receiver: 'gruppe:tanzen/weg' }));

		expect(result).toStrictEqual(UNKNOWN_RECEIVER);
		expect(mockedSend).not.toHaveBeenCalled();
	});

	it.each([
		['a path of one segment', 'gruppe:tanzen'],
		['an address', 'gruppe:victim@example.com'],
		['a parent segment', 'gruppe:../little-diamonds'],
	])('refuses %s before asking Sanity', async (_case, receiver) => {
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'production' },
		);

		const result = await sendContactForm(validContactInput({ receiver }));

		expect(result).toStrictEqual(UNKNOWN_RECEIVER);
		expect(mockedFetch).not.toHaveBeenCalled();
		expect(mockedSend).not.toHaveBeenCalled();
	});
});

describe('building the resend request', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		mockedSend.mockReset();
		mockedContactForwardEmail.mockReset();
		mockedFetch.mockReset();
	});

	it('sets bcc to it@tsg-irlich.de, replyTo to the sender and the exact subject', async () => {
		mockSendSuccess();
		mockedContactForwardEmail.mockReturnValue(CONTACT_FORWARD_EMAIL_STUB);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'development' },
		);

		await sendContactForm(
			validContactInput({ email: 'sender@example.com', name: 'Erika Musterfrau' }),
		);

		const [sendArgs] = mockedSend.mock.calls[0];

		// The full argument object, not a picked subset — this is the one case in the file that
		// guards `from` (and any unexpected extra field), so a regression that corrupts, drops or
		// hardcodes the wrong sender address would otherwise be invisible to this suite. `from` is
		// hard-coded from `send-contact-form.ts` rather than imported. `react` is matched against
		// the mocked `ContactForwardEmail`'s stubbed return value, since the mock's actual props are
		// covered by the dedicated test below.
		expect(sendArgs).toStrictEqual({
			bcc: ['it@tsg-irlich.de'],
			from: 'TSG Irlich - Benachrichtigungen <webseite@notifications.tsg-irlich.de>',
			react: CONTACT_FORWARD_EMAIL_STUB,
			replyTo: 'sender@example.com',
			subject: 'Webseiten-Kontaktformular: Neue Nachricht von Erika Musterfrau',
			to: 'it@tsg-irlich.de',
		});
	});

	it('passes the input-derived props to the contact forward email, plus a baseUrl', async () => {
		mockSendSuccess();
		mockedFetch.mockResolvedValue(RECEIVERS);
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'development' },
		);

		await sendContactForm(
			validContactInput({
				email: 'sender@example.com',
				message: MESSAGE,
				name: 'Erika Musterfrau',
				receiver: 'football',
			}),
		);

		const [props] = mockedContactForwardEmail.mock.calls[0];

		expect(mockedContactForwardEmail).toHaveBeenCalledOnce();
		// The whole prop object, not a subset — `baseUrl` is pinned to a literal rather than merely
		// typed. `getBaseUrl()` (`src/utils/url.ts`) checks `VERCEL_PROJECT_PRODUCTION_URL` first, which
		// is left unstubbed by the `{ NODE_ENV: 'development' }` env below and is unset in this test
		// run, then `NODE_ENV`, which is `'development'` here — so it falls through to the localhost
		// default. Hard-coded here rather than imported, per the "never derive an expected value from a
		// constant the implementation also imports" rule. `receiver` is the name the contact page gives
		// the submitted key, not anything the client sent.
		expect(props).toStrictEqual({
			baseUrl: 'http://localhost:3000',
			contactEmail: 'sender@example.com',
			contactMessage: MESSAGE,
			contactName: 'Erika Musterfrau',
			receiver: 'Trainerteam Fußball',
		});
	});
});

describe('surfacing a resend failure', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		mockedSend.mockReset();
		mockedContactForwardEmail.mockReset();
		mockedFetch.mockReset();
	});

	it('surfaces "Email could not be sent" when resend returns an error, after logging it', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockReturnValue();
		const resendError = {
			message: 'Missing required field',
			name: 'missing_required_field' as const,
			statusCode: 422,
		};
		mockedSend.mockResolvedValue({ data: null, error: resendError, headers: null });
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'development' },
		);

		const result = await sendContactForm(validContactInput());

		expect(result).toStrictEqual({ serverError: GENERIC_SERVER_ERROR });
		expect(errorSpy).toHaveBeenCalledWith('Resend API error:', resendError);
		expect(errorSpy).toHaveBeenCalledWith('Action error:', 'Email could not be sent');
	});
});

describe('validating the submitted input', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		mockedSend.mockReset();
		mockedContactForwardEmail.mockReset();
		mockedFetch.mockReset();
	});

	it('never calls send when the input fails contactFormSchema', async () => {
		const { sendContactForm } = await loadWithEnv<SendContactFormModule>(
			'@/actions/send-contact-form',
			{ NODE_ENV: 'development' },
		);

		const result = await sendContactForm(validContactInput({ message: 'zu kurz' }));

		expect(result).toStrictEqual({
			validationErrors: {
				message: { _errors: ['Die Nachricht muss mindestens 32 Zeichen lang sein.'] },
			},
		});
		expect(mockedSend).not.toHaveBeenCalled();
	});
});

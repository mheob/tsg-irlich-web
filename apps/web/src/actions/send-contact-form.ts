'use server';

import { returnValidationErrors } from 'next-safe-action';

import { ContactForwardEmail } from '@tsgi-web/email';

import { assertHuman } from '@/lib/actions/bot-protection';
import { actionClient } from '@/lib/actions/safe-action';
import { env } from '@/lib/env';
import { resend } from '@/lib/resend';
import { client } from '@/lib/sanity/client';
import {
	contactReceiversQuery,
	trialGroupReceiversQuery,
} from '@/lib/sanity/queries/pages/contact';
import { contactFormSchema } from '@/lib/validations/contact-form';
import type {
	ContactReceiversQueryResult,
	TrialGroupReceiversQueryResult,
} from '@/types/sanity.types.generated';
import { isTrialReceiver, parseTrialReceiver } from '@/utils/trial';
import { getBaseUrl } from '@/utils/url';

/** The revalidation webhook expires this tag whenever the contact page is published. */
const CONTACT_TAG = 'contact';
const RECEIVERS_REVALIDATE_SECONDS = 3600;
/** The webhook expires these tags when a group, or the department in its path, is published. */
const GROUP_TAGS = ['group', 'department'];

/** Where a message goes: an address and the name the forwarded email shows for it. */
type Receiver = Pick<NonNullable<ContactReceiversQueryResult>[number], 'email' | 'name'>;

/**
 * Looks a receiver of the contact page up by its key. The address only ever comes from Sanity:
 * trusting one the client sends would let anyone mail any address through the notification
 * sender (WEB-410).
 *
 * @param key - The `_key` the form submitted.
 * @returns The receiver, or `undefined` when the contact page lists no receiver with that key.
 */
async function findReceiver(key: string): Promise<Receiver | undefined> {
	const receivers = await client.fetch<ContactReceiversQueryResult>(
		contactReceiversQuery,
		{},
		{
			next: { revalidate: RECEIVERS_REVALIDATE_SECONDS, tags: [CONTACT_TAG] },
			perspective: 'published',
		},
	);

	return receivers?.find((receiver) => receiver._key === key);
}

/**
 * Looks the group of a trial request up by its path (WEB-423). Like a receiver of the contact page,
 * the address only ever comes from Sanity, here from the published group. The groups are read as
 * one cached list, so a made-up path costs neither a request to Sanity nor a cache entry.
 *
 * @param path - The path of the group, `<department>/<group>`.
 * @returns The group as receiver, or `undefined` when no published group has that path.
 */
async function findTrialGroup(path: string): Promise<Receiver | undefined> {
	const groups = await client.fetch<TrialGroupReceiversQueryResult>(
		trialGroupReceiversQuery,
		{},
		{
			next: { revalidate: RECEIVERS_REVALIDATE_SECONDS, tags: GROUP_TAGS },
			perspective: 'published',
		},
	);

	return groups.find((group) => group.path === path);
}

/**
 * Resolves the receiver value of the form: the path of a group for a trial request, otherwise the
 * key of a receiver of the contact page.
 *
 * @param value - The submitted receiver value.
 * @returns The receiver, or `undefined` when the value names none.
 */
async function resolveReceiver(value: string): Promise<Receiver | undefined> {
	if (isTrialReceiver(value)) {
		const path = parseTrialReceiver(value);

		return path ? findTrialGroup(`${path.department}/${path.slug}`) : undefined;
	}

	return findReceiver(value);
}

export const sendContactForm = actionClient
	.inputSchema(contactFormSchema)
	.action(async ({ parsedInput: data }) => {
		await assertHuman();
		const { email, message, name, receiver: receiverKey } = data;

		const receiver = receiverKey === undefined ? undefined : await resolveReceiver(receiverKey);

		if (receiverKey !== undefined && !receiver) {
			returnValidationErrors(contactFormSchema, {
				receiver: { _errors: ['Unbekannter Empfänger.'] },
			});
		}

		const to =
			env('NODE_ENV') === 'production'
				? (receiver?.email ?? 'info@tsg-irlich.de')
				: 'it@tsg-irlich.de';

		const { error } = await resend.emails.send({
			bcc: ['it@tsg-irlich.de'],
			from: 'TSG Irlich - Benachrichtigungen <webseite@notifications.tsg-irlich.de>',
			react: ContactForwardEmail({
				baseUrl: getBaseUrl(),
				contactEmail: email,
				contactMessage: message,
				contactName: name,
				receiver: receiver?.name,
			}),
			replyTo: email,
			subject: `Webseiten-Kontaktformular: Neue Nachricht von ${name}`,
			to,
		});

		if (error) {
			console.error('Resend API error:', error);
			throw new Error('Email could not be sent');
		}
	});

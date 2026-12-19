import { describe, expect, it } from 'vite-plus/test';

import contactPage from './contact';

interface Field {
	readonly description?: string;
	readonly fields?: readonly Field[];
	readonly name: string;
	readonly type?: string;
	readonly validation?: unknown;
}

describe('the contact page', () => {
	it('offers an optional message the form shows for a trial request', () => {
		const content = (contactPage.fields as readonly Field[]).find(
			(field) => field.name === 'content',
		);
		const trialMessage = content?.fields?.find((field) => field.name === 'trialMessage');

		expect(content?.fields?.map((field) => field.name)).toStrictEqual([
			'receiver',
			'trialMessage',
			'contactPersonsSection',
		]);
		expect(trialMessage?.type).toBe('text');
		expect(trialMessage?.validation).toBeUndefined();
		expect(trialMessage?.description).toContain(
			'„Hallo, ich möchte gern ein Probetraining machen.“',
		);
	});
});

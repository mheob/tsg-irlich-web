import { describe, expect, it } from 'vite-plus/test';

import singleGroupPage from './index';

interface Field {
	readonly description?: string;
	readonly fields?: readonly Field[];
	readonly group?: string;
	readonly groups?: readonly { readonly name: string; readonly title: string }[];
	readonly name: string;
	readonly validation?: unknown;
}

function getContent(): Field {
	const content = (singleGroupPage.fields as readonly Field[]).find(
		(field) => field.name === 'content',
	);
	if (!content) {
		throw new Error('Expected the group page to declare a "content" field.');
	}
	return content;
}

describe('the page every group shares', () => {
	it('offers an optional trial section after the training times', () => {
		const content = getContent();
		const trialSection = content.fields?.find((field) => field.name === 'trialSection');

		expect(content.fields?.map((field) => field.name)).toStrictEqual([
			'contactPersonsSection',
			'trainingSection',
			'trialSection',
		]);
		expect(trialSection?.group).toBe('trial');
		expect(content.groups).toContainEqual({ name: 'trial', title: 'Probetraining' });
	});

	it('requires none of the trial texts, so the page stays valid without them', () => {
		const trialSection = getContent().fields?.find((field) => field.name === 'trialSection');

		expect(trialSection?.validation).toBeUndefined();
		expect(trialSection?.fields?.map((field) => field.name)).toStrictEqual([
			'title',
			'text',
			'buttonLabel',
		]);
		expect(trialSection?.fields?.every((field) => field.validation === undefined)).toBe(true);
	});

	it('names the text the website shows while a trial field is empty', () => {
		const trialSection = getContent().fields?.find((field) => field.name === 'trialSection');

		expect(trialSection?.fields?.map((field) => field.description)).toStrictEqual([
			expect.stringContaining('„Probetraining“'),
			expect.stringContaining(
				'„Lust mitzumachen? Komm unverbindlich zu einem Probetraining. Schreib uns vorher kurz, dann melden sich die Trainer bei dir.“',
			),
			expect.stringContaining('„Probetraining anfragen“'),
		]);
	});
});

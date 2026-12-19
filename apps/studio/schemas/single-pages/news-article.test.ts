import { describe, expect, it } from 'vite-plus/test';

import newsArticlePage from './news-article';

interface Field {
	readonly description?: string;
	readonly fields?: readonly Field[];
	readonly group?: string;
	readonly name: string;
	readonly validation?: unknown;
}

function getTeamCard(): Field {
	const teamCard = (newsArticlePage.fields as readonly Field[]).find(
		(field) => field.name === 'teamCard',
	);
	if (!teamCard) {
		throw new Error('Expected the article page to declare a "teamCard" field.');
	}
	return teamCard;
}

describe('the page every article shares', () => {
	it('puts the hero into "Allgemein" and the card into a tab of its own', () => {
		expect(newsArticlePage.groups).toStrictEqual([
			{ name: 'general', title: 'Allgemein' },
			{ name: 'teamCard', title: 'Mitmachen-Karte' },
		]);
		expect(
			(newsArticlePage.fields as readonly Field[]).map((field) => [field.name, field.group]),
		).toStrictEqual([
			['title', 'general'],
			['subtitle', 'general'],
			['teamCard', 'teamCard'],
		]);
	});

	it('offers optional texts for the card that leads to a group or department', () => {
		const teamCard = getTeamCard();

		expect(teamCard.validation).toBeUndefined();
		expect(teamCard.fields?.map((field) => field.name)).toStrictEqual([
			'title',
			'text',
			'teamButtonLabel',
			'groupButtonLabel',
			'departmentButtonLabel',
		]);
		expect(teamCard.fields?.every((field) => field.validation === undefined)).toBe(true);
	});

	it('names the text the website shows while a field is empty', () => {
		const descriptions = getTeamCard().fields?.map((field) => field.description);

		expect(descriptions).toStrictEqual([
			expect.stringContaining('„Mitmachen“'),
			expect.stringContaining(
				'„Lust bekommen, selbst mitzumachen? Hier erfährst du, wann und wo trainiert wird.“',
			),
			expect.stringContaining('„Zur Mannschaft“'),
			expect.stringContaining('„Zur Gruppe“'),
			expect.stringContaining('„Zur Abteilung“'),
		]);
	});
});

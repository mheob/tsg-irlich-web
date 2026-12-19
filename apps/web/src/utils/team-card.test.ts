import { describe, expect, it } from 'vite-plus/test';

import type { TeamCardGroup } from '@/utils/team-card';
import { getTeamCardTargets } from '@/utils/team-card';

const GROUP_IMAGE = { _type: 'extendedImage', alt: 'Gruppenfoto' } as const;
const DEPARTMENT_IMAGE = { _type: 'extendedImage', alt: 'Abteilungsfoto' } as const;

function group(
	slug: string,
	title: string,
	department: Partial<NonNullable<TeamCardGroup['department']>> | null,
): TeamCardGroup {
	return {
		_type: 'group',
		department: department && {
			cardImage: DEPARTMENT_IMAGE,
			isTeamSport: false,
			slug: null,
			title: null,
			...department,
		},
		featuredImage: GROUP_IMAGE,
		slug,
		title,
	};
}

const FOOTBALL = { isTeamSport: true, slug: 'fussball', title: 'Fußball' };
const DANCE = { slug: 'tanzen', title: 'Tanzen' };

describe('the targets of the team card', () => {
	it('has none without a matching group', () => {
		expect(getTeamCardTargets([])).toStrictEqual([]);
	});

	it('leads to the one group of a team sport as a team', () => {
		expect(getTeamCardTargets([group('1-mannschaft', '1. Mannschaft', FOOTBALL)])).toStrictEqual([
			{
				href: '/angebot/fussball/1-mannschaft',
				image: GROUP_IMAGE,
				kind: 'team',
				subtitle: 'Fußball',
				title: '1. Mannschaft',
			},
		]);
	});

	it('leads to the one group of any other department as a group', () => {
		expect(getTeamCardTargets([group('wandern', 'Wandern', DANCE)])).toStrictEqual([
			{
				href: '/angebot/tanzen/wandern',
				image: GROUP_IMAGE,
				kind: 'group',
				subtitle: 'Tanzen',
				title: 'Wandern',
			},
		]);
	});

	it('leads to the department when several of its groups match', () => {
		expect(
			getTeamCardTargets([
				group('funky-diamonds', 'Funky Diamonds', DANCE),
				group('sweet-diamonds', 'Sweet Diamonds', DANCE),
				group('magic-diamonds', 'Magic Diamonds', DANCE),
				group('little-diamonds', 'Little Diamonds', DANCE),
			]),
		).toStrictEqual([
			{ href: '/angebot/tanzen', image: DEPARTMENT_IMAGE, kind: 'department', title: 'Tanzen' },
		]);
	});

	it('names one target per department, in the order of the groups', () => {
		const targets = getTeamCardTargets([
			group('1-mannschaft', '1. Mannschaft', FOOTBALL),
			group('funky-diamonds', 'Funky Diamonds', DANCE),
			group('sweet-diamonds', 'Sweet Diamonds', DANCE),
		]);

		expect(targets.map((target) => [target.kind, target.href])).toStrictEqual([
			['team', '/angebot/fussball/1-mannschaft'],
			['department', '/angebot/tanzen'],
		]);
	});

	it('leaves out a group that has no page', () => {
		expect(
			getTeamCardTargets([
				group('ohne-abteilung', 'Ohne Abteilung', null),
				group('ohne-slug', 'Ohne Slug', { slug: null, title: 'Kurse' }),
			]),
		).toStrictEqual([]);
	});

	it('counts only the groups with a page when it decides between group and department', () => {
		expect(
			getTeamCardTargets([
				group('yoga', 'Yoga', { slug: 'kurse', title: 'Kurse' }),
				{ ...group('aerobic', 'Aerobic', { slug: 'kurse', title: 'Kurse' }), slug: null },
			]).map((target) => [target.kind, target.href]),
		).toStrictEqual([['group', '/angebot/kurse/yoga']]);
	});
});

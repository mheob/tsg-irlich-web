import { describe, expect, it, vi } from 'vite-plus/test';

import type { TeamCardTarget } from '@/utils/team-card';

import { renderWithUser } from '../../../../../../test-utils/render';
import { TeamCard } from './team-card';

// The images go through `urlForImage`, which reaches `src/lib/sanity/api.ts` — and that asserts
// its project variables at import time (see `sponsors.test.tsx`).
vi.hoisted(() => {
	globalThis.process.env.NEXT_PUBLIC_SANITY_DATASET = 'test-dataset';
	globalThis.process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = 'test-project';
});

const IMAGE = {
	_type: 'extendedImage',
	alt: 'Die 1. Mannschaft vor dem Spiel',
	asset: { _ref: 'image-abc123def456-800x600-jpg', _type: 'reference' },
} as const;

const TEAM: TeamCardTarget = {
	href: '/angebot/fussball/1-mannschaft',
	image: IMAGE,
	kind: 'team',
	subtitle: 'Fußball',
	title: '1. Mannschaft',
};

describe('the team card beside an article', () => {
	it('shows nothing without a target', () => {
		const { container } = renderWithUser(<TeamCard targets={[]} />);

		expect(container.innerHTML).toBe('');
	});

	it('heads the card and invites the reader with the default texts', () => {
		const { getByRole, getByText } = renderWithUser(<TeamCard targets={[TEAM]} />);

		expect(getByRole('heading', { level: 2, name: 'Mitmachen' })).not.toBeNull();
		expect(
			getByText('Lust bekommen, selbst mitzumachen? Hier erfährst du, wann und wo trainiert wird.'),
		).not.toBeNull();
	});

	it('is a region named by its heading, so assistive technology can jump to it', () => {
		const { getByRole } = renderWithUser(
			<TeamCard targets={[TEAM]} texts={{ title: 'Dabei sein' }} />,
		);

		expect(getByRole('region', { name: 'Dabei sein' })).not.toBeNull();
	});

	it('names the team with its department and links it', () => {
		const { getByRole, getByText } = renderWithUser(<TeamCard targets={[TEAM]} />);

		expect(getByText('1. Mannschaft')).not.toBeNull();
		expect(getByText('Fußball')).not.toBeNull();
		expect(getByRole('img', { name: 'Die 1. Mannschaft vor dem Spiel' })).not.toBeNull();
		expect(getByRole('link', { name: 'Zur Mannschaft' }).getAttribute('href')).toBe(
			'/angebot/fussball/1-mannschaft',
		);
	});

	it('names the button after the kind of target', () => {
		const { getByRole } = renderWithUser(
			<TeamCard
				targets={[
					{ ...TEAM, href: '/angebot/kurse/yoga', kind: 'group', title: 'Yoga' },
					{ href: '/angebot/tanzen', image: IMAGE, kind: 'department', title: 'Tanzen' },
				]}
			/>,
		);

		expect(getByRole('link', { name: 'Zur Gruppe' }).getAttribute('href')).toBe(
			'/angebot/kurse/yoga',
		);
		expect(getByRole('link', { name: 'Zur Abteilung' }).getAttribute('href')).toBe(
			'/angebot/tanzen',
		);
	});

	it('shows the texts the editors set instead of the defaults', () => {
		const { getByRole, getByText } = renderWithUser(
			<TeamCard
				targets={[TEAM, { ...TEAM, href: '/angebot/tanzen', kind: 'department', title: 'Tanzen' }]}
				texts={{
					departmentButtonLabel: 'Abteilung ansehen',
					teamButtonLabel: 'Team ansehen',
					text: 'Komm vorbei!',
					title: 'Dabei sein',
				}}
			/>,
		);

		expect(getByRole('heading', { level: 2, name: 'Dabei sein' })).not.toBeNull();
		expect(getByText('Komm vorbei!')).not.toBeNull();
		expect(getByRole('link', { name: 'Team ansehen' })).not.toBeNull();
		expect(getByRole('link', { name: 'Abteilung ansehen' })).not.toBeNull();
	});
});

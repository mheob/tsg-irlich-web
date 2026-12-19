import { notFound } from 'next/navigation';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import ContactPage, { generateMetadata } from '@/app/kontakt/page';
import { ContactForm } from '@/components/section/contact-form';
import { ContactPersons } from '@/components/section/contact-persons';
import { Hero } from '@/components/section/hero';
import { Newsletter } from '@/components/section/newsletter';
import type { client } from '@/lib/sanity/client';
import { siteImagesQuery } from '@/lib/sanity/queries/shared/site-images';

import { itFollowsTheMetadataContract } from '../../../test-utils/page-contract';
import { PAGE_HERO_IMAGE, SITE_IMAGES } from '../../../test-utils/page-images';
import { findElement } from '../../../test-utils/react-tree';
import { clientFetchMock } from '../../../test-utils/sanity-client-mock';
// The contact form pulls in the server action, which pulls in `src/lib/resend.ts` — and that
// reads its API key at import time. `vi.hoisted` runs before the imports are evaluated, which a
// plain `vi.stubEnv` at the file's top level would not.
vi.hoisted(() => {
	// `globalThis` rather than the `node:process` import: that binding is itself only initialized
	// after the hoisted block runs.
	globalThis.process.env.RESEND_API_KEY = 'test-resend-key';
});

vi.mock(import('@/lib/sanity/client'), () => ({
	client: {
		config: () => ({ dataset: 'test-dataset', projectId: 'test-project' }),
		fetch: vi.fn(),
	} as unknown as typeof client,
}));

vi.mock(import('next/navigation'), () => ({
	notFound: vi.fn(() => {
		throw new Error('NEXT_NOT_FOUND');
	}),
}));

const mockedFetch = clientFetchMock();

function buildPage(meta?: Record<string, unknown>): Record<string, unknown> {
	return {
		content: {
			contactPersonsSection: { contactPersons: [], title: 'Ansprechpartner' },
			receiver: [{ _key: 'board', name: 'Vorstand' }],
		},
		meta,
		subtitle: 'So erreichst du uns',
		title: 'Kontakt',
	};
}

/**
 * Answers the page query with the page and the site images query with the images of the site
 * settings.
 *
 * @param siteImages - What the site images query finds.
 */
function mockPageWithSiteImages(siteImages: unknown = SITE_IMAGES): void {
	const answers = new Map<string, unknown>([[siteImagesQuery, siteImages]]);
	// oxlint-disable-next-line typescript/require-await -- stands in for an async fetcher
	mockedFetch.mockImplementation(async (query: string) => answers.get(query) ?? buildPage());
}

describe('contact page', () => {
	afterEach(() => {
		mockedFetch.mockReset();
	});

	describe('metadata', () => {
		// oxlint-disable-next-line vitest/require-hook -- registers `it` cases, not setup code
		itFollowsTheMetadataContract({
			build: buildPage,
			buildWithHeroImage: (heroImage, meta) => ({ ...buildPage(meta), heroImage }),
			fetchMock: mockedFetch,
			generateMetadata,
			path: '/kontakt',
			title: 'Kontakt',
		});
	});

	describe('rendering', () => {
		it('shows the hero image of the page', async () => {
			mockedFetch.mockResolvedValue({ ...buildPage(), heroImage: PAGE_HERO_IMAGE });

			const hero = findElement(await ContactPage(), Hero);

			expect(hero?.props.image?.alt).toBe('Hero der Seite');
			expect(hero?.props.image?.src).toContain('heroimg111');
		});

		it('gives up when the document is missing', async () => {
			mockedFetch.mockResolvedValue(null);

			await expect(ContactPage()).rejects.toThrow('NEXT_NOT_FOUND');
			expect(vi.mocked(notFound)).toHaveBeenCalledWith();
		});

		it('heads the page with its title and subtitle', async () => {
			mockedFetch.mockResolvedValue(buildPage());

			const hero = findElement(await ContactPage(), Hero);

			expect(hero?.props).toMatchObject({ subTitle: 'So erreichst du uns', title: 'Kontakt' });
		});

		it('offers the form the receivers the document names, by key and name only', async () => {
			mockedFetch.mockResolvedValue(buildPage());

			const form = findElement(await ContactPage(), ContactForm);

			expect(form?.props.receiver).toStrictEqual([{ _key: 'board', name: 'Vorstand' }]);
		});

		it('offers the form the groups a trial request may go to and the message it starts with', async () => {
			const trialGroups = [{ path: 'tanzen/little-diamonds', title: 'Little Diamonds' }];
			const page = buildPage();
			mockedFetch.mockResolvedValue({
				...page,
				content: { ...(page.content as object), trialMessage: 'Hallo, wann darf ich kommen?' },
				trialGroups,
			});

			const form = findElement(await ContactPage(), ContactForm);

			expect(form?.props.trialGroups).toStrictEqual(trialGroups);
			expect(form?.props.trialMessage).toBe('Hallo, wann darf ich kommen?');
		});

		it('shows the contact images of the site settings next to the form', async () => {
			mockPageWithSiteImages();

			const form = findElement(await ContactPage(), ContactForm);

			expect(form?.props.images.map((image) => image?.alt)).toStrictEqual([
				'Spielerin am Telefon',
				'Mannschaftsfoto',
				'PR-Team bei der Arbeit',
			]);
		});

		it('names a contact image without alt text after the form heading', async () => {
			mockPageWithSiteImages({
				...SITE_IMAGES,
				contactFormImages: [{ ...SITE_IMAGES.contactFormImages[0], alt: '' }],
			});

			const form = findElement(await ContactPage(), ContactForm);

			expect(form?.props.images[0]?.alt).toBe('Kontaktiere uns');
		});

		it('lists the contact persons and the newsletter sign-up', async () => {
			mockedFetch.mockResolvedValue(buildPage());

			const page = await ContactPage();

			expect(findElement(page, ContactPersons)?.props).toMatchObject({
				title: 'Ansprechpartner',
			});
			expect(findElement(page, Newsletter)).toBeDefined();
		});
	});
});

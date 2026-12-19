import type { Metadata } from 'next';
import { stegaClean } from 'next-sanity';
import { notFound } from 'next/navigation';

import { ContactForm } from '@/components/section/contact-form';
import { ContactPersons } from '@/components/section/contact-persons';
import { Hero } from '@/components/section/hero';
import { Newsletter } from '@/components/section/newsletter';
import { CONTACT_FORM_TITLE } from '@/constants/contact-form';
import { client } from '@/lib/sanity/client';
import { contactPageQuery } from '@/lib/sanity/queries/pages/contact';
import { siteImagesQuery } from '@/lib/sanity/queries/shared/site-images';
import type { ContactPageQueryResult, SiteImagesQueryResult } from '@/types/sanity.types.generated';
import { getPageHeroImage } from '@/utils/hero-image';
import { getPageMetadata } from '@/utils/metadata';
import { resolveSectionImages } from '@/utils/section-images';

export async function generateMetadata(): Promise<Metadata> {
	const page = await client.fetch<ContactPageQueryResult>(contactPageQuery);

	if (!page) {
		return {};
	}

	return getPageMetadata({
		image: page.heroImage,
		meta: page.meta,
		path: '/kontakt',
		title: page.title,
	});
}

export default async function ContactPage() {
	const [page, siteImages] = await Promise.all([
		client.fetch<ContactPageQueryResult>(contactPageQuery),
		client.fetch<SiteImagesQueryResult>(siteImagesQuery),
	]);

	if (!page) {
		notFound();
	}

	return (
		<>
			<Hero
				image={getPageHeroImage(page.heroImage, page.title)}
				subTitle={page.subtitle}
				title={page.title}
			/>
			<ContactForm
				images={resolveSectionImages(siteImages?.contactFormImages, CONTACT_FORM_TITLE)}
				// The hero already heads the page with the same words; a second heading would only repeat it.
				isTitleHeading={stegaClean(page.title) !== CONTACT_FORM_TITLE}
				receiver={page.content.receiver}
				trialGroups={page.trialGroups}
				trialMessage={page.content.trialMessage}
			/>
			<ContactPersons {...page.content.contactPersonsSection} />
			<Newsletter />
		</>
	);
}

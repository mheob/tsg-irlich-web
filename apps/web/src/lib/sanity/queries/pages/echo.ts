import { defineQuery } from 'next-sanity';

import { contactPersons, finishedEchoIssue, meta } from '@/lib/sanity/queries';

/** What a card, the issue page and its download button need of an issue. */
const echoIssueCard = /* groq */ `
	_id,
	title,
	"slug": slug.current,
	releaseDate,
	intro,
	"indexable": coalesce(indexable, true),
	"cover": pages[0] { _type, asset },
	"pdf": pdf.asset-> { originalFilename, size, url }
`;

/** The archive's own page: hero, intro and meta. */
export const echoOverviewPageQuery = defineQuery(`
	*[_type == 'echoOverview'][0] {
		title,
		subtitle,
		intro,
		${meta}
	}
`);

/**
 * The hero image of the archive's own page, which the pages of the issues show as well. Without one
 * they fall back to the hero image of the about page.
 */
export const echoOverviewHeroImageQuery = defineQuery(`*[_type == 'echoOverview'][0].heroImage`);

/**
 * The contact persons of the news overview. The archive and every issue page show the same section
 * as `/news`, so the editors maintain it in one place.
 */
export const echoContactPersonsQuery = defineQuery(`
	*[_type == 'newsOverview'][0].content.contactPersonsSection {
		...,
		contactPersons[]-> {
			${contactPersons}
		}
	}
`);

/** How many finished issues there are, for the pagination. */
export const echoIssuesTotalQuery = defineQuery(`count(*[${finishedEchoIssue}])`);

/** A slice of the finished issues, newest first. `$end` is exclusive. */
export const echoIssuesQuery = defineQuery(`
	*[${finishedEchoIssue}] | order(releaseDate desc) [$start...$end] {
		${echoIssueCard}
	}
`);

/** One finished issue with every page, for its own page. */
export const echoIssueQuery = defineQuery(`
	*[${finishedEchoIssue} && slug.current == $slug][0] {
		${echoIssueCard},
		${meta},
		"pages": pages[] { _key, _type, asset },
		"pageSize": pages[0].asset->metadata.dimensions { height, width }
	}
`);

/** The slugs of every finished issue, for `generateStaticParams`. */
export const echoIssueSlugsQuery = defineQuery(`*[${finishedEchoIssue}].slug.current`);

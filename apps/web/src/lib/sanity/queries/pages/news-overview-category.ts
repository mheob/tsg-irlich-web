import { defineQuery } from 'next-sanity';

import { contactPersons } from '@/lib/sanity/queries';

import { newsArticle } from '../shared/news';

/**
 * Query to get the news overview category page
 *
 * @returns The news overview category page
 */
const newsOverviewCategoryPageQuery = defineQuery(`
	*[_type == 'newsOverviewCategory'][0] {
		...,
		content {
			contactPersonsSection {
				...,
				contactPersons[]-> {
					${contactPersons}
				}
			},
			emptyCategoryNotice
		}
	}
`);

/**
 * Query to get the hero image of the category pages. Without one they show the hero image of the
 * news overview.
 *
 * @returns The hero image of the category pages
 */
const newsOverviewCategoryHeroImageQuery = defineQuery(
	`*[_type == 'newsOverviewCategory'][0].heroImage`,
);

/**
 * Query to get the news articles for a given category
 *
 * @param category - The category to get the news articles for
 * @param start - The start index
 * @param end - The end index
 * @returns An array of news articles
 */
const newsArticlesPaginatedForCategoryQuery = defineQuery(`
	*[_type == 'news.article' && $category in categories[]->slug.current]
	| order(publishedAt desc) [$start..$end] {
		${newsArticle}
	}
`);

/**
 * Query to get the total number of news articles for a given category
 *
 * @param category - The category to get the total number of news articles for
 * @returns The total number of news articles
 */
const newsArticlesTotalForCategoryQuery = defineQuery(`
	count(*[_type == "news.article" && $category in categories[]->slug.current])
`);

export {
	newsOverviewCategoryHeroImageQuery,
	newsOverviewCategoryPageQuery,
	newsArticlesPaginatedForCategoryQuery,
	newsArticlesTotalForCategoryQuery,
};

import type { NewsArticleContentQueryResult } from '@/types/sanity.types';

/**
 * The downloads an article can offer: a download whose asset was deleted resolves to `null` and
 * would only link to nothing. The page asks this too, to know whether anything follows the text.
 *
 * @param downloads - The downloads of the article.
 * @returns The downloads that have a file, in the order of the editors.
 */
function getAvailableDownloads(downloads: ArticleDownloads): NonNullable<ArticleDownloads> {
	return downloads?.filter((download) => download.document.asset?.url) ?? [];
}

type ArticleDownloads = NonNullable<NewsArticleContentQueryResult>['downloads'];

export { getAvailableDownloads, type ArticleDownloads };

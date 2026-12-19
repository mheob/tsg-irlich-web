import { describe, expect, it } from 'vite-plus/test';

import type { ArticleDownloads } from './article-downloads';
import { getAvailableDownloads } from './article-downloads';

function buildDownloads(downloads: unknown[]): ArticleDownloads {
	// The generated type carries more fields than a fixture needs to name.
	return downloads as unknown as ArticleDownloads;
}

describe('the downloads an article can offer', () => {
	it('keeps the downloads that have a file, in their order', () => {
		const jhv = { _key: 'jhv', document: { asset: { url: 'https://cdn.example/jhv.pdf' } } };
		const flyer = { _key: 'flyer', document: { asset: { url: 'https://cdn.example/flyer.pdf' } } };

		expect(getAvailableDownloads(buildDownloads([jhv, flyer]))).toStrictEqual([jhv, flyer]);
	});

	it('drops a download whose asset was deleted', () => {
		const deleted = { _key: 'deleted', document: { asset: null } };

		expect(getAvailableDownloads(buildDownloads([deleted]))).toStrictEqual([]);
	});

	it('answers an article without downloads with an empty list', () => {
		expect(getAvailableDownloads(null)).toStrictEqual([]);
	});
});

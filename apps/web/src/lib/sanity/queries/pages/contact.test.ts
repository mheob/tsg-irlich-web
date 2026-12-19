import { describe, expect, it } from 'vite-plus/test';

import { contactPageQuery } from './contact';

describe('contact queries', () => {
	// WEB-410: the page hands the receivers to a client component, so every field the query keeps
	// ends up in the HTML and the RSC payload. The server action looks the address up by key.
	it('hands the page the receivers without their addresses', () => {
		expect(contactPageQuery).toContain('receiver[] { _key, name }');
	});

	// WEB-423: the same holds for the groups a trial button may name. Every group has an address, so
	// one more field here would publish all of them with the contact page.
	it('hands the page the trial groups with their path and title only', () => {
		const projection = /"trialGroups":[^{]*\{(?<fields>[^}]*)\}/u.exec(contactPageQuery)?.groups
			?.fields;

		expect(projection?.replaceAll(/\s+/gu, ' ').trim()).toBe(
			'"path": department->slug.current + "/" + slug.current, title,',
		);
	});
});

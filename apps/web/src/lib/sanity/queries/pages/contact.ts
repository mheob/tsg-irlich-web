import { defineQuery } from 'next-sanity';

import { contactPersons } from '@/lib/sanity/queries';

/**
 * Query to get the contact page
 *
 * The receivers keep only their key and name: the page hands them to the contact form, a client
 * component, so an address here would be published in the HTML (WEB-410). The server action reads
 * the address with {@link contactReceiversQuery}. For the same reason `trialGroups`, the groups a
 * trial button of a group page may name, carry only their path and title (WEB-423); the action
 * reads the address with {@link trialGroupReceiversQuery}.
 *
 * @returns The contact page
 */
export const contactPageQuery = defineQuery(`
	*[_type == 'contact'][0] {
		...,
		content {
			...,
			receiver[] { _key, name },
			contactPersonsSection {
				...,
				contactPersons[]-> {
					${contactPersons}
				}
			}
		},
		"trialGroups": *[
			_type == 'group' &&
			defined(slug.current) &&
			defined(department->slug.current)
		] | order(title asc) {
			"path": department->slug.current + "/" + slug.current,
			title,
		},
	}
`);

/**
 * Query to get the receivers of the contact form with their addresses, for the server action only
 *
 * @returns The receivers of the contact page, `null` while the page does not exist
 */
export const contactReceiversQuery = defineQuery(
	`*[_type == 'contact'][0].content.receiver[] { _key, email, name }`,
);

/**
 * Query to get the groups a trial request may go to, with their addresses, for the server action
 * only. One list for every path, so a made-up path costs neither a request nor a cache entry.
 *
 * @returns The path, the address and the title of every group with a page
 */
export const trialGroupReceiversQuery = defineQuery(`
	*[
		_type == 'group' &&
		defined(slug.current) &&
		defined(department->slug.current)
	] {
		"path": department->slug.current + "/" + slug.current,
		email,
		"name": title,
	}
`);

/**
 * Query to get the hero image of the contact page, which the feedback page shows as well
 *
 * @returns The hero image of the contact page
 */
export const contactHeroImageQuery = defineQuery(`*[_type == 'contact'][0].heroImage`);

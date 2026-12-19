import { describe, expect, it } from 'vite-plus/test';

import {
	getTrialRequestHref,
	isTrialReceiver,
	parseTrialReceiver,
	toTrialReceiver,
} from '@/utils/trial';

describe('the link to a trial request', () => {
	it('opens the contact form with the path of the group', () => {
		expect(getTrialRequestHref('tanzen', 'little-diamonds')).toBe(
			'/kontakt?gruppe=tanzen/little-diamonds#kontaktformular',
		);
	});

	it('encodes a segment that would break the query', () => {
		expect(getTrialRequestHref('kurse', 'a&b')).toBe('/kontakt?gruppe=kurse/a%26b#kontaktformular');
	});
});

describe('the receiver value of a group', () => {
	it('carries the path of the group and reads back the same path', () => {
		const value = toTrialReceiver('tanzen/little-diamonds');

		expect(value).toBe('gruppe:tanzen/little-diamonds');
		expect(parseTrialReceiver(value)).toStrictEqual({
			department: 'tanzen',
			slug: 'little-diamonds',
		});
	});

	it.each([
		['the key of a contact page receiver', '14c26e91ca4c'],
		['an empty path', 'gruppe:'],
		['a path of one segment', 'gruppe:tanzen'],
		['a path of three segments', 'gruppe:tanzen/kids/extra'],
		['an empty segment', 'gruppe:tanzen/'],
		['a parent segment', 'gruppe:../little-diamonds'],
		['a segment with whitespace', 'gruppe:tanzen/little diamonds'],
		['an address', 'gruppe:info@tsg-irlich.de'],
	])('reads no group from %s', (_case, value) => {
		expect(parseTrialReceiver(value)).toBeUndefined();
	});
});

describe('telling a group from a receiver of the contact page', () => {
	it('marks every value with the group prefix as a group, a malformed one included', () => {
		expect(isTrialReceiver('gruppe:tanzen/little-diamonds')).toBe(true);
		expect(isTrialReceiver('gruppe:victim@example.com')).toBe(true);
	});

	it('leaves the key of a receiver of the contact page to the contact page', () => {
		expect(isTrialReceiver('14c26e91ca4c')).toBe(false);
	});
});

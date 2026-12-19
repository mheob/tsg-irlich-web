import { CONTACT_FORM_ID } from '@/constants/contact-form';

/** The query parameter of `/kontakt` that names the group a trial request is for. */
const TRIAL_GROUP_PARAM = 'gruppe';

/** Marks a receiver value as the path of a group, apart from the keys of the contact page. */
const TRIAL_RECEIVER_PREFIX = 'gruppe:';

/** Two segments, `<department>/<group>`, neither empty, a parent or anything with whitespace. */
const GROUP_PATH_PATTERN = /^(?<department>[^\s/]+)\/(?<slug>[^\s/]+)$/u;
const PARENT_SEGMENTS = new Set(['.', '..']);

/**
 * Builds the link from a group page to the contact form with the group as receiver. It carries the
 * path of the group, never an address (WEB-410): the server looks the address up.
 *
 * @param department - The slug of the department the group belongs to.
 * @param group - The slug of the group.
 * @returns The path of the contact page with the group and the anchor of the form.
 */
function getTrialRequestHref(department: string, group: string): string {
	const path = `${encodeURIComponent(department)}/${encodeURIComponent(group)}`;

	return `/kontakt?${TRIAL_GROUP_PARAM}=${path}#${CONTACT_FORM_ID}`;
}

/**
 * Turns the path of a group into the value the receiver select submits for it.
 *
 * @param path - The path of the group, `<department>/<group>`.
 * @returns The receiver value.
 */
function toTrialReceiver(path: string): string {
	return `${TRIAL_RECEIVER_PREFIX}${path}`;
}

/**
 * Tells whether a receiver value is meant as a group, well formed or not. The server action refuses
 * a malformed one instead of looking it up among the keys of the contact page.
 *
 * @param value - The submitted receiver value.
 * @returns `true` for every value with the prefix of a group.
 */
function isTrialReceiver(value: string): boolean {
	return value.startsWith(TRIAL_RECEIVER_PREFIX);
}

/**
 * Reads the group a receiver value names. Group slugs carry no format check in the studio, so any
 * segment without slash or whitespace counts; the value only ever reaches a GROQ parameter.
 *
 * @param value - The submitted receiver value.
 * @returns The slugs of department and group, or `undefined` for any other value.
 */
function parseTrialReceiver(value: string): TrialGroupPath | undefined {
	if (!isTrialReceiver(value)) {
		return undefined;
	}

	const groups = GROUP_PATH_PATTERN.exec(value.slice(TRIAL_RECEIVER_PREFIX.length))?.groups;
	const department = groups?.department;
	const slug = groups?.slug;

	if (!department || !slug || PARENT_SEGMENTS.has(department) || PARENT_SEGMENTS.has(slug)) {
		return undefined;
	}

	return { department, slug };
}

/** The slugs that address a group. */
interface TrialGroupPath {
	department: string;
	slug: string;
}

export {
	getTrialRequestHref,
	isTrialReceiver,
	parseTrialReceiver,
	toTrialReceiver,
	TRIAL_GROUP_PARAM,
	type TrialGroupPath,
};

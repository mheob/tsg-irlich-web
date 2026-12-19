import type { ExtendedImage } from '@/types/sanity.types';
import { getInternalHref } from '@/utils/links';

/**
 * Turns the groups of one department into its target.
 *
 * @param departmentSlug - The slug of the department.
 * @param entries - Its matching groups that have a page, at least one.
 * @returns The target, or nothing for a department without a title.
 */
function toTarget(departmentSlug: string, entries: TeamCardGroupWithPage[]): TeamCardTarget[] {
	const [first] = entries;
	const { department } = first.group;

	if (!department) {
		return [];
	}

	if (entries.length === 1) {
		return [
			{
				href: first.href,
				image: first.group.featuredImage,
				kind: department.isTeamSport === true ? 'team' : 'group',
				subtitle: department.title ?? undefined,
				title: first.group.title ?? '',
			},
		];
	}

	const href = getInternalHref({ _type: 'department', slug: departmentSlug });

	return href && department.title
		? [{ href, image: department.cardImage, kind: 'department', title: department.title }]
		: [];
}

/**
 * Builds the targets of the card that leads from an article to the people it reports on (WEB-423).
 * The matching groups are taken by department: one group of a department is a target of its own,
 * several groups of one department make the department the target. A group without a page is left
 * out before that decision, so it neither shows nor turns its department into the target.
 *
 * @param groups - The groups whose news category the article has, in the order the card lists them.
 * @returns One target per department, in the order of its first group.
 */
function getTeamCardTargets(groups: readonly TeamCardGroup[]): TeamCardTarget[] {
	const byDepartment = new Map<string, TeamCardGroupWithPage[]>();

	for (const group of groups) {
		const departmentSlug = group.department?.slug;
		const href = getInternalHref({ _type: 'group', department: departmentSlug, slug: group.slug });

		if (departmentSlug && href && group.title) {
			byDepartment.set(departmentSlug, [
				...(byDepartment.get(departmentSlug) ?? []),
				{ group, href },
			]);
		}
	}

	return [...byDepartment.entries()].flatMap(([departmentSlug, entries]) =>
		toTarget(departmentSlug, entries),
	);
}

/** A group whose news category the article has, as the article query projects it. */
interface TeamCardGroup {
	_type: 'group';
	department: null | {
		cardImage?: ExtendedImage | null;
		isTeamSport?: boolean | null;
		slug: null | string;
		title: null | string;
	};
	featuredImage?: ExtendedImage | null;
	slug: null | string;
	title: null | string;
}

/** A matching group together with the path of its page. */
interface TeamCardGroupWithPage {
	group: TeamCardGroup;
	href: string;
}

/** Where the card leads: a group, named as a team in a team sport, or a department. */
interface TeamCardTarget {
	href: string;
	image?: ExtendedImage | null;
	kind: 'department' | 'group' | 'team';
	subtitle?: string;
	title: string;
}

export { getTeamCardTargets, type TeamCardGroup, type TeamCardTarget };

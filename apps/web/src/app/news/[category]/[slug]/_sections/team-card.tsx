import Image from 'next/image';
import Link from 'next/link';
import type { ComponentPropsWithoutRef } from 'react';

import { ButtonLink } from '@/components/ui/button';
import { TEAM_CARD_DEFAULTS } from '@/constants/join';
import { urlForImage } from '@/lib/sanity/utils';
import type { NewsArticleHeroQueryResult } from '@/types/sanity.types';
import type { TeamCardTarget } from '@/utils/team-card';

const IMAGE_SIZE = 64;
/** The card shows once per page, so a fixed id names its region. */
const TITLE_ID = 'mitmachen-titel';

/** The texts the editors set for the card; an unset one falls back to its default. */
type TeamCardTexts = NonNullable<NewsArticleHeroQueryResult>['teamCard'];

/** The field of the button label per kind of target. */
const BUTTON_LABEL_FIELDS = {
	department: 'departmentButtonLabel',
	group: 'groupButtonLabel',
	team: 'teamButtonLabel',
} as const satisfies Record<TeamCardTarget['kind'], keyof typeof TEAM_CARD_DEFAULTS>;

/**
 * The section below an article that leads to the group or department it reports on (WEB-423). It
 * follows the downloads and shares their look: a heading of the article's prose, then one row per
 * target between lines.
 *
 * @param props - The props of the section, passed on to it apart from the two below.
 * @param props.targets - Where the section leads, from `getTeamCardTargets`.
 * @param props.texts - The texts the editors set.
 * @returns The section, or nothing when the article matches no group.
 */
function TeamCard({ targets, texts, ...props }: Readonly<TeamCardProps>) {
	if (targets.length === 0) {
		return null;
	}

	return (
		<section aria-labelledby={TITLE_ID} {...props}>
			<h2 id={TITLE_ID}>{texts?.title ?? TEAM_CARD_DEFAULTS.title}</h2>
			<p>{texts?.text ?? TEAM_CARD_DEFAULTS.text}</p>

			<ul className="not-prose mt-4 divide-y border-y">
				{targets.map((target) => {
					const imageSource = urlForImage(target.image, IMAGE_SIZE * 2, IMAGE_SIZE * 2);
					const labelField = BUTTON_LABEL_FIELDS[target.kind];

					return (
						<li className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center" key={target.href}>
							<div className="flex grow items-center gap-4">
								{imageSource && target.image?.alt && (
									<Image
										alt={target.image.alt}
										className="size-16 shrink-0 rounded-full object-cover"
										height={IMAGE_SIZE}
										src={imageSource}
										width={IMAGE_SIZE}
									/>
								)}

								<div className="flex flex-col gap-1">
									<div className="text-lg font-bold">{target.title}</div>
									{target.subtitle && (
										<div className="text-sm text-muted-foreground">{target.subtitle}</div>
									)}
								</div>
							</div>

							<ButtonLink
								className="self-start sm:self-auto"
								render={<Link href={target.href} />}
								variant="secondary"
							>
								{texts?.[labelField] ?? TEAM_CARD_DEFAULTS[labelField]}
							</ButtonLink>
						</li>
					);
				})}
			</ul>
		</section>
	);
}

interface TeamCardProps extends ComponentPropsWithoutRef<'section'> {
	targets: readonly TeamCardTarget[];
	texts?: TeamCardTexts;
}

export { TeamCard };

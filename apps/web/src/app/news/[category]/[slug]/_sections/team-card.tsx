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
 * The card beside an article that leads to the group or department it reports on (WEB-423).
 *
 * @param props - The props of the card, passed on to its section apart from the two below.
 * @param props.targets - Where the card leads, from `getTeamCardTargets`.
 * @param props.texts - The texts the editors set.
 * @returns The card, or nothing when the article matches no group.
 */
function TeamCard({ targets, texts, ...props }: Readonly<TeamCardProps>) {
	if (targets.length === 0) {
		return null;
	}

	return (
		<section aria-labelledby={TITLE_ID} {...props}>
			<h2 className="text-2xl font-bold uppercase" id={TITLE_ID}>
				{texts?.title ?? TEAM_CARD_DEFAULTS.title}
			</h2>
			<p className="mt-3">{texts?.text ?? TEAM_CARD_DEFAULTS.text}</p>

			<ul className="mt-6 flex flex-col gap-8">
				{targets.map((target) => {
					const imageSource = urlForImage(target.image, IMAGE_SIZE * 2, IMAGE_SIZE * 2);
					const labelField = BUTTON_LABEL_FIELDS[target.kind];

					return (
						<li key={target.href}>
							<div className="flex items-center gap-4">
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
									<div className="text-xl font-bold">{target.title}</div>
									{target.subtitle && (
										<div className="text-muted-foreground">{target.subtitle}</div>
									)}
								</div>
							</div>

							<ButtonLink className="mt-4" render={<Link href={target.href} />} variant="secondary">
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

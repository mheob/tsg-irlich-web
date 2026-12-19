import Link from 'next/link';

import { ButtonLink } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/section-header';
import { TRIAL_DEFAULTS } from '@/constants/join';
import type { OfferGroupsGroupPageQueryResult } from '@/types/sanity.types';
import { getTrialRequestHref } from '@/utils/trial';

/** The texts the editors set for the section; an unset one falls back to its default. */
type TrialTexts = NonNullable<OfferGroupsGroupPageQueryResult>['content']['trialSection'];

/**
 * The section below the training times that leads to a trial request: the contact form with the
 * group as its receiver (WEB-423). It sits on the blue band, so the call stands out between the
 * grey training times and the white news, and its button is the yellow one.
 *
 * @param props - The props of the section.
 * @param props.department - The slug of the department, free of the stega encoding of draft mode.
 * @param props.group - The slug of the group, free of the stega encoding of draft mode.
 * @param props.texts - The texts the editors set.
 * @returns The section.
 */
function Trial({ department, group, texts }: Readonly<TrialProps>) {
	return (
		<section className="bg-primary text-primary-foreground">
			<div className="container mx-auto px-5 py-14 md:py-24">
				<SectionHeader title={texts?.title ?? TRIAL_DEFAULTS.title} isCentered isCenteredOnDesktop>
					{/* The global `p` colour does not inherit, so the text takes the band's colour itself. */}
					<p className="mt-4 text-primary-foreground">{texts?.text ?? TRIAL_DEFAULTS.text}</p>
				</SectionHeader>

				<div className="mt-10 flex justify-center">
					<ButtonLink
						render={<Link href={getTrialRequestHref(department, group)} />}
						variant="secondary"
					>
						{texts?.buttonLabel ?? TRIAL_DEFAULTS.buttonLabel}
					</ButtonLink>
				</div>
			</div>
		</section>
	);
}

interface TrialProps {
	department: string;
	group: string;
	texts?: TrialTexts;
}

export { Trial };

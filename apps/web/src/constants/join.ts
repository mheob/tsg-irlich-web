// The texts of the ways in that the editors may leave empty (WEB-423). The studio names each of
// them in the description of its field, so both sides have to change together.

/** The card on an article that leads to its group or department (`news-article-page.teamCard`). */
export const TEAM_CARD_DEFAULTS = {
	departmentButtonLabel: 'Zur Abteilung',
	groupButtonLabel: 'Zur Gruppe',
	teamButtonLabel: 'Zur Mannschaft',
	text: 'Lust bekommen, selbst mitzumachen? Hier erfährst du, wann und wo trainiert wird.',
	title: 'Mitmachen',
} as const;

/** The section of a group page that leads to a trial request (`singleGroupPage.content.trialSection`). */
export const TRIAL_DEFAULTS = {
	buttonLabel: 'Probetraining anfragen',
	text: 'Lust mitzumachen? Komm unverbindlich zu einem Probetraining. Schreib uns vorher kurz, dann melden sich die Trainer bei dir.',
	title: 'Probetraining',
} as const;

/** The message the contact form starts a trial request with (`contact.content.trialMessage`). */
export const TRIAL_MESSAGE_DEFAULT = 'Hallo, ich möchte gern ein Probetraining machen.';

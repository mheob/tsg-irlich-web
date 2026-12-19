import { RiFileTextLine, RiTeamLine } from 'react-icons/ri';
import { defineField, defineType } from 'sanity';

import { general } from '@/shared/field-groups';
import { defaultHeroFields } from '@/shared/fields/general';

/** The tab of the card that leads from an article to the group or department it reports on. */
const teamCardGroup = {
	name: 'teamCard',
	title: 'Mitmachen-Karte',
};

// Every text is optional, so the page stays valid until the editors fill it in: the website shows
// the default each description names (WEB-423).
const teamCardField = defineField({
	description:
		'Der Abschnitt unter einem Artikel, nach den Downloads. Er führt zur Gruppe, deren News-Kategorie der Artikel hat, oder zur Abteilung, wenn mehrere Gruppen einer Abteilung passen. Ohne passende Gruppe erscheint er nicht.',
	fields: [
		defineField({
			description: 'Leer lassen für „Mitmachen“.',
			name: 'title',
			title: 'Überschrift',
			type: 'string',
		}),
		defineField({
			description:
				'Leer lassen für „Lust bekommen, selbst mitzumachen? Hier erfährst du, wann und wo trainiert wird.“',
			name: 'text',
			rows: 3,
			title: 'Text',
			type: 'text',
		}),
		defineField({
			description:
				'Der Button zu einer Gruppe einer Teamsport-Abteilung. Leer lassen für „Zur Mannschaft“.',
			name: 'teamButtonLabel',
			title: 'Button-Text bei einer Mannschaft',
			type: 'string',
		}),
		defineField({
			description: 'Der Button zu jeder anderen Gruppe. Leer lassen für „Zur Gruppe“.',
			name: 'groupButtonLabel',
			title: 'Button-Text bei einer Gruppe',
			type: 'string',
		}),
		defineField({
			description:
				'Der Button zur Abteilung, wenn mehrere ihrer Gruppen passen. Leer lassen für „Zur Abteilung“.',
			name: 'departmentButtonLabel',
			title: 'Button-Text bei einer Abteilung',
			type: 'string',
		}),
	],
	group: teamCardGroup.name,
	icon: RiTeamLine,
	name: 'teamCard',
	title: 'Mitmachen-Karte',
	type: 'object',
});

const newsArticlePage = defineType({
	// ?: the "slug" and `meta` comes from the news article itself; this page is rather the layout.
	fields: [...defaultHeroFields, teamCardField],
	groups: [general, teamCardGroup],
	icon: RiFileTextLine,
	name: 'news-article-page',
	preview: {
		prepare: () => ({ title: 'Alle Artikelseiten' }),
	},
	title: 'Alle Artikelseiten',
	type: 'document',
});

export default newsArticlePage;

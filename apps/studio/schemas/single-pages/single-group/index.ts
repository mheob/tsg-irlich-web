import { RiGroupLine, RiLinksLine } from 'react-icons/ri';
import { defineField, defineType } from 'sanity';

import { content, general } from '@/shared/field-groups';
import { defaultHeroFields } from '@/shared/fields/general';

import { contactPersons, trainings, trial } from './_groups';
import { contactPersonsField } from './contact-persons';
import { trainingsField } from './training';
import { trialField } from './trial';

const singleGroupPage = defineType({
	fields: [
		// ?: the "slug" and `meta` comes from the news article itself; this page is rather the layout

		// General
		...defaultHeroFields,

		// Content
		defineField({
			fields: [contactPersonsField, trainingsField, trialField],
			group: 'content',
			groups: [contactPersons, trainings, trial],
			icon: RiLinksLine,
			name: 'content',
			title: 'Inhalte',
			type: 'object',
			validation: (Rule) => Rule.required(),
		}),
	],
	groups: [general, content],
	icon: RiGroupLine,
	name: 'singleGroupPage',
	preview: {
		prepare: () => ({ title: 'Alle Gruppenseiten' }),
	},
	title: 'Alle Gruppenseiten',
	type: 'document',
});

export default singleGroupPage;

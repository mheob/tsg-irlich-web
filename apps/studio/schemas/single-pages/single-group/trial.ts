import { RiUserAddLine } from 'react-icons/ri';
import { defineField } from 'sanity';

// Every text is optional, so the page stays valid until the editors fill it in: the website shows
// the default each description names (WEB-423).
export const trialField = defineField({
	description:
		'Der Abschnitt unter den Trainingszeiten jeder Gruppe. Sein Button öffnet das Kontaktformular mit der Gruppe als Empfänger. Die vorausgefüllte Nachricht steht auf der Seite „Kontakt“.',
	fields: [
		defineField({
			description: 'Leer lassen für „Probetraining“.',
			name: 'title',
			title: 'Überschrift',
			type: 'string',
		}),
		defineField({
			description:
				'Leer lassen für „Lust mitzumachen? Komm unverbindlich zu einem Probetraining. Schreib uns vorher kurz, dann melden sich die Trainer bei dir.“',
			name: 'text',
			rows: 3,
			title: 'Text',
			type: 'text',
		}),
		defineField({
			description: 'Leer lassen für „Probetraining anfragen“.',
			name: 'buttonLabel',
			title: 'Button-Text',
			type: 'string',
		}),
	],
	group: 'trial',
	icon: RiUserAddLine,
	name: 'trialSection',
	title: 'Probetraining',
	type: 'object',
});

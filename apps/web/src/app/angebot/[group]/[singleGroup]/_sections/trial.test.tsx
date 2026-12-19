import { describe, expect, it } from 'vite-plus/test';

import { renderWithUser } from '../../../../../../test-utils/render';
import { Trial } from './trial';

describe('the trial section of a group page', () => {
	it('invites to a trial with the default texts', () => {
		const { getByRole, getByText } = renderWithUser(
			<Trial department="tanzen" group="little-diamonds" />,
		);

		expect(getByRole('heading', { level: 2, name: 'Probetraining' })).not.toBeNull();
		expect(
			getByText(
				'Lust mitzumachen? Komm unverbindlich zu einem Probetraining. Schreib uns vorher kurz, dann melden sich die Trainer bei dir.',
			),
		).not.toBeNull();
	});

	it('opens the contact form with the group as receiver', () => {
		const { getByRole } = renderWithUser(<Trial department="tanzen" group="little-diamonds" />);

		expect(getByRole('link', { name: 'Probetraining anfragen' }).getAttribute('href')).toBe(
			'/kontakt?gruppe=tanzen/little-diamonds#kontaktformular',
		);
	});

	it('shows the texts the editors set instead of the defaults', () => {
		const { getByRole, getByText } = renderWithUser(
			<Trial
				department="fussball"
				group="1-mannschaft"
				texts={{ buttonLabel: 'Jetzt anfragen', text: 'Komm vorbei!', title: 'Schnuppern' }}
			/>,
		);

		expect(getByRole('heading', { level: 2, name: 'Schnuppern' })).not.toBeNull();
		expect(getByText('Komm vorbei!')).not.toBeNull();
		expect(getByRole('link', { name: 'Jetzt anfragen' }).getAttribute('href')).toBe(
			'/kontakt?gruppe=fussball/1-mannschaft#kontaktformular',
		);
	});
});

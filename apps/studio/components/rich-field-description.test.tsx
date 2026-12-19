import { ThemeProvider } from '@sanity/ui';
import { buildTheme } from '@sanity/ui/theme';
import { renderToStaticMarkup } from 'react-dom/server';
import type { StringInputProps } from 'sanity';
import { describe, expect, it, vi } from 'vite-plus/test';

import { withRichDescription } from './rich-field-description';

const THEME = buildTheme();

const RichDescriptionInput = withRichDescription(
	<span>
		Siehe <a href="https://lucide.dev/icons/">Lucide</a>
	</span>,
);

/**
 * Renders the input with a stand-in for the studio's own input.
 *
 * @param renderDefault - The stand-in for the studio's own input.
 * @returns The markup.
 */
function renderInput(renderDefault: StringInputProps['renderDefault']): string {
	const props = { renderDefault, value: 'users' } as unknown as StringInputProps;

	return renderToStaticMarkup(
		<ThemeProvider theme={THEME}>
			<RichDescriptionInput {...props} />
		</ThemeProvider>,
	);
}

describe('an input with a rich description', () => {
	it('shows the description, link included, above the input of the studio', () => {
		const markup = renderInput(() => <input aria-label="Icon" />);

		expect(markup).toContain('<a href="https://lucide.dev/icons/">Lucide</a>');
		expect(markup.indexOf('Lucide')).toBeLessThan(markup.indexOf('<input aria-label="Icon"/>'));
	});

	it('leaves the input itself to the studio', () => {
		const renderDefault = vi.fn(() => <input aria-label="Icon" />);

		renderInput(renderDefault);

		expect(renderDefault).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ value: 'users' }),
		);
	});
});

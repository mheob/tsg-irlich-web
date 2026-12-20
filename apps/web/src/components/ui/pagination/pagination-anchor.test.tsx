/* oxlint-disable next/no-html-link-for-pages -- plain anchors keep the router of Next.js out of the test */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { renderWithUser } from '../../../../test-utils/render';
import { PaginationAnchor } from './pagination-anchor';

/** The top of the anchor in the window; the test moves it as the page above it changes. */
const position = { top: 500 };

function Page({ label }: Readonly<{ label: string }>) {
	return (
		<PaginationAnchor>
			<a href="/news/seite/3">{label}</a>
			<a href="/news/seite/4">weiter</a>
		</PaginationAnchor>
	);
}

function preventNavigation(event: Event) {
	event.preventDefault();
}

/**
 * Clicks the link, then shows the page it leads to with the anchor at another height.
 *
 * @param label - The link to click.
 * @param newTop - Where the anchor sits on the new page.
 * @param address - The address the new page shows.
 */
async function pageTo(label: string, newTop: number, address: string) {
	const view = renderWithUser(<Page label="eins" />);
	await view.user.click(view.getByRole('link', { name: label }));
	position.top = newTop;
	globalThis.history.replaceState(null, '', address);
	view.rerender(<Page label="zwei" />);
}

describe('the pagination anchor', () => {
	const scrollBy = vi.fn();

	beforeEach(() => {
		position.top = 500;
		globalThis.history.replaceState(null, '', '/news');
		// oxlint-disable-next-line vitest/prefer-mock-return-shorthand -- the value follows `position`
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
			() => ({ top: position.top }) as DOMRect,
		);
		globalThis.scrollBy = scrollBy;
		scrollBy.mockClear();
		// jsdom cannot navigate; the router of Next.js would take the click.
		document.addEventListener('click', preventNavigation);
	});

	afterEach(() => {
		document.removeEventListener('click', preventNavigation);
		vi.restoreAllMocks();
	});

	it('scrolls by the height the content above it gained', async () => {
		await pageTo('eins', 620, '/news/seite/3');

		expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ behavior: 'instant', top: 120 });
	});

	it('scrolls up by the height the content above it lost', async () => {
		await pageTo('eins', 380, '/news/seite/3');

		expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ behavior: 'instant', top: -120 });
	});

	it('leaves the window alone when the anchor did not move', async () => {
		await pageTo('eins', 500, '/news/seite/3');

		expect(scrollBy).not.toHaveBeenCalled();
	});

	it('ignores a page that is not the one the link leads to', async () => {
		await pageTo('eins', 620, '/news/seite/9');

		expect(scrollBy).not.toHaveBeenCalled();
	});

	it('ignores a click with a modifier key', async () => {
		const view = renderWithUser(<Page label="eins" />);
		await view.user.keyboard('{Control>}');
		await view.user.click(view.getByRole('link', { name: 'eins' }));
		await view.user.keyboard('{/Control}');
		position.top = 620;
		globalThis.history.replaceState(null, '', '/news/seite/3');
		view.rerender(<Page label="zwei" />);

		expect(scrollBy).not.toHaveBeenCalled();
	});

	it('ignores a click that is not on a link', async () => {
		const view = renderWithUser(<Page label="eins" />);
		// oxlint-disable-next-line typescript/no-non-null-assertion -- the wrapper is rendered
		await view.user.click(view.container.firstElementChild!);
		position.top = 620;
		globalThis.history.replaceState(null, '', '/news/seite/3');
		view.rerender(<Page label="zwei" />);

		expect(scrollBy).not.toHaveBeenCalled();
	});

	it('scrolls once only', async () => {
		const view = renderWithUser(<Page label="eins" />);
		await view.user.click(view.getByRole('link', { name: 'eins' }));
		position.top = 620;
		globalThis.history.replaceState(null, '', '/news/seite/3');
		view.rerender(<Page label="zwei" />);
		position.top = 700;
		view.rerender(<Page label="drei" />);

		expect(scrollBy).toHaveBeenCalledOnce();
	});

	it('forgets a click whose page took too long', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		const view = renderWithUser(<Page label="eins" />);
		await view.user.click(view.getByRole('link', { name: 'eins' }));
		vi.setSystemTime(Date.now() + 11_000);
		position.top = 620;
		globalThis.history.replaceState(null, '', '/news/seite/3');
		view.rerender(<Page label="zwei" />);
		vi.useRealTimers();

		expect(scrollBy).not.toHaveBeenCalled();
	});
});

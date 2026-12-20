'use client';

import type { MouseEvent, ReactNode } from 'react';
import { useLayoutEffect, useRef } from 'react';

/** How long a click waits for its page. A page that comes later is not the answer to that click. */
const MAX_WAIT_MS = 10_000;

/**
 * The pagination the visitor clicked in, and where it sat in the globalThis. The page is rebuilt for the
 * next one, so the position outlives the component instance and lives here.
 */
let pending: PendingClick | null = null;

/**
 * Whether a click opens the link in the same tab, the way a plain click does.
 *
 * @param event - The click.
 * @returns `true` for a click with a modifier key or with another button than the primary one.
 */
function isModifiedClick(event: MouseEvent): boolean {
	return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/**
 * Whether the page now shown is the one the click asked for.
 *
 * @param click - The remembered click.
 * @returns `true` when the address is the link's and the click is recent.
 */
function isAnswerTo(click: PendingClick): boolean {
	const { pathname, search } = globalThis.location;
	return click.href === `${pathname}${search}` && Date.now() - click.at <= MAX_WAIT_MS;
}

/**
 * Keeps the pagination where it is in the window while paging. The page above it changes its height
 * (the last page lists fewer items, a title wraps onto two lines), which would move the links away
 * from the pointer. After the page change the window scrolls by the difference, before the browser
 * paints, so only the content above the pagination moves.
 *
 * A click with a modifier key (a new tab), a click that is not the primary one and the browser's
 * back and forward buttons go their usual way.
 *
 * @param props - The wrapper's props.
 * @param props.children - The pagination.
 * @param props.className - Classes for the wrapper.
 * @returns The wrapper around the pagination.
 */
function PaginationAnchor({ children, className }: Readonly<PaginationAnchorProps>) {
	const ref = useRef<HTMLDivElement>(null);

	// Without dependencies: the page change reaches this component as new children, whether it is a
	// new instance or the same one (the search keeps its route and changes only its query).
	useLayoutEffect(() => {
		const element = ref.current;
		const click = pending;
		if (!element || !click || !isAnswerTo(click)) {
			return;
		}

		pending = null;
		const shift = element.getBoundingClientRect().top - click.top;
		if (shift !== 0) {
			globalThis.scrollBy({ behavior: 'instant', top: shift });
		}
	});

	function remember(event: MouseEvent<HTMLDivElement>) {
		const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
		const element = ref.current;
		if (!link || !element || isModifiedClick(event)) {
			pending = null;
			return;
		}

		const { pathname, search } = new URL(link.getAttribute('href') ?? '', globalThis.location.href);
		pending = {
			at: Date.now(),
			href: `${pathname}${search}`,
			top: element.getBoundingClientRect().top,
		};
	}

	return (
		// The click is only observed, the links do the work; the wrapper has no role of its own.
		<div className={className} onClickCapture={remember} ref={ref}>
			{children}
		</div>
	);
}

interface PaginationAnchorProps {
	children: ReactNode;
	className?: string;
}

interface PendingClick {
	at: number;
	href: string;
	top: number;
}

export { PaginationAnchor };

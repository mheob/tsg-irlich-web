import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import { useSearchParam } from './use-search-param';

function Probe() {
	return <output>{useSearchParam('gruppe') ?? 'keiner'}</output>;
}

describe('search param hook', () => {
	afterEach(() => {
		globalThis.history.replaceState(null, '', '/');
	});

	it('reads the value of the parameter from the address', () => {
		globalThis.history.replaceState(null, '', '/kontakt?gruppe=tanzen/little-diamonds');

		const { result } = renderHook(() => useSearchParam('gruppe'));

		expect(result.current).toBe('tanzen/little-diamonds');
	});

	it('is null while the address does not carry the parameter', () => {
		globalThis.history.replaceState(null, '', '/kontakt?andere=1');

		const { result } = renderHook(() => useSearchParam('gruppe'));

		expect(result.current).toBeNull();
	});

	it('follows the address when the browser goes back or forward', () => {
		const { result } = renderHook(() => useSearchParam('gruppe'));

		act(() => {
			globalThis.history.replaceState(null, '', '/kontakt?gruppe=kurse/yoga');
			globalThis.dispatchEvent(new PopStateEvent('popstate'));
		});

		expect(result.current).toBe('kurse/yoga');
	});

	it('is null on the server, so a static page renders without it', () => {
		globalThis.history.replaceState(null, '', '/kontakt?gruppe=tanzen/little-diamonds');

		expect(renderToString(<Probe />)).toBe('<output>keiner</output>');
	});
});

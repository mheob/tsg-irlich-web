import { useSyncExternalStore } from 'react';

/**
 * Listens for the browser moving through its history, the one way the address changes under a
 * page that stays mounted.
 *
 * @param onChange - Called when the address may have changed.
 * @returns A function that removes the listener.
 */
function subscribe(onChange: () => void): () => void {
	globalThis.addEventListener('popstate', onChange);

	return () => {
		globalThis.removeEventListener('popstate', onChange);
	};
}

/**
 * The snapshot of the server render and of the hydration pass, which must agree with it.
 *
 * @returns Always `null`.
 */
function getServerSnapshot(): null {
	return null;
}

/**
 * Reads a query parameter of the address in the browser. Unlike `useSearchParams` of Next.js it
 * keeps a static page static: the server and the hydration pass see `null`, the render after that
 * sees the parameter, without a mismatch and without opting the page into rendering on the client.
 *
 * @param name - The name of the parameter.
 * @returns Its first value, or `null` while the address does not carry it or on the server.
 */
export function useSearchParam(name: string): null | string {
	return useSyncExternalStore(
		subscribe,
		() => new URLSearchParams(globalThis.location.search).get(name),
		getServerSnapshot,
	);
}

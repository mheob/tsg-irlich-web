import type {
	DocumentActionComponent,
	DocumentActionDescription,
	DocumentActionProps,
} from 'sanity';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { createPublishWithSlugHistoryAction } from './publish-with-slug-history';

const studio = vi.hoisted(() => ({
	action: vi.fn(),
	fetch: vi.fn(),
	pushToast: vi.fn(),
}));

// The action only needs the client of the studio. Calling the component as a plain function is
// enough once that hook is replaced, because it renders nothing itself.
vi.mock(import('sanity'), async (importOriginal) => ({
	...(await importOriginal()),
	useClient: (() => ({ action: studio.action, fetch: studio.fetch })) as never,
}));

vi.mock(import('@sanity/ui/toast'), () => ({
	useToast: (() => ({ push: studio.pushToast })) as never,
}));

const calls: string[] = [];

const originalOnHandle = vi.fn(() => {
	calls.push('publish');
});

const originalDescription: DocumentActionDescription = {
	disabled: false,
	label: 'Veröffentlichen',
	onHandle: originalOnHandle,
	shortcut: 'Ctrl+Alt+P',
	title: 'Alle Änderungen veröffentlichen',
	tone: 'default',
};

const publishAction = Object.assign(
	vi.fn<DocumentActionComponent>(() => originalDescription),
	{ action: 'publish', displayName: 'PublishAction' } as const,
);

function createProps(documents: Partial<DocumentActionProps>): DocumentActionProps {
	return {
		draft: null,
		id: 'yoga',
		published: null,
		type: 'group',
		...documents,
	} as DocumentActionProps;
}

/**
 * Clicks the button of the wrapped action and waits until the click has been handled.
 *
 * @param action - The description the wrapped action returned.
 */
async function click(action: DocumentActionDescription | null): Promise<void> {
	// The studio ignores what `onHandle` returns, but the wrapped one returns the promise of its click.
	const onHandle = action?.onHandle as (() => Promise<void>) | undefined;
	await onHandle?.();
}

/**
 * What the action sends before it publishes: the fields of the history, set on the draft, with the
 * five seconds an editor waits for them at most.
 *
 * @param id - The published id of the document.
 * @param set - The fields of the history.
 * @returns The arguments of `client.action`.
 */
function savedHistory(
	id: string,
	set: Record<string, string[]>,
): [Record<string, unknown>, { timeout: number }] {
	return [
		{
			actionType: 'sanity.action.document.edit',
			draftId: `drafts.${id}`,
			patch: { set },
			publishedId: id,
		},
		{ timeout: 5000 },
	];
}

function wrap(props: DocumentActionProps): DocumentActionDescription | null {
	return createPublishWithSlugHistoryAction(publishAction)(props);
}

const departmentRows = [
	{ _id: 'kurse', slug: 'kurse' },
	{ _id: 'weitere-sportarten', slug: 'weitere-sportarten' },
];

const publishedGroup = { _id: 'yoga', department: { _ref: 'kurse' }, slug: { current: 'yoga' } };

describe('publish action with slug history', () => {
	beforeEach(() => {
		calls.length = 0;
		originalOnHandle.mockClear();
		publishAction.mockClear();
		// The action awaits what the client answers, so a plain value stands in for its response.
		studio.action.mockReset().mockImplementation(() => {
			calls.push('patch');
			return { transactionId: 'tx' };
		});
		studio.fetch.mockReset().mockResolvedValue(departmentRows);
		studio.pushToast.mockReset();
	});

	afterEach(() => {
		// Puts `console.warn` back, which the tests of a failed lookup silence.
		vi.restoreAllMocks();
	});

	describe('what the original action decides', () => {
		it('keeps label, shortcut, tooltip, tone and disabled state of the original', () => {
			const action = wrap(createProps({ draft: publishedGroup as never }));

			expect(action).toMatchObject({
				disabled: false,
				label: 'Veröffentlichen',
				shortcut: 'Ctrl+Alt+P',
				title: 'Alle Änderungen veröffentlichen',
				tone: 'default',
			});
		});

		it('hands the props of the studio on to the original action', () => {
			const props = createProps({ draft: publishedGroup as never });

			wrap(props);

			expect(publishAction).toHaveBeenCalledWith(props);
		});

		it('offers nothing where the original offers nothing', () => {
			publishAction.mockReturnValueOnce(null);

			expect(wrap(createProps({}))).toBeNull();
		});

		it('leaves a button without a handler untouched', () => {
			const alreadyPublished: DocumentActionDescription = {
				disabled: true,
				label: 'Veröffentlichen',
				title: 'Bereits veröffentlicht',
			};
			publishAction.mockReturnValueOnce(alreadyPublished);

			expect(wrap(createProps({}))).toBe(alreadyPublished);
		});

		// A release publishes its versions as a whole, so the history of a version is filled in by hand.
		it('leaves the original untouched for a version in a release', () => {
			const inRelease = createProps({
				draft: { _id: 'drafts.tanz', slug: { current: 'tanzen' } } as never,
				id: 'tanz',
				published: { _id: 'tanz', slug: { current: 'tanz' } } as never,
				type: 'department',
				version: { _id: 'versions.fruehjahr.tanz', slug: { current: 'tanzen' } } as never,
			});

			expect(wrap(inRelease)).toBe(originalDescription);
		});

		it('stays the publish action, so filters and other plugins still find it', () => {
			const wrapped = createPublishWithSlugHistoryAction(publishAction);

			expect(wrapped.action).toBe('publish');
		});
	});

	describe('for a department', () => {
		const props = createProps({
			draft: {
				_id: 'drafts.tanz',
				previousSlugs: ['tanz-alt'],
				slug: { current: 'tanzen' },
			} as never,
			id: 'tanz',
			published: { _id: 'tanz', slug: { current: 'tanz' } } as never,
			type: 'department',
		});

		it('remembers the published slug before it publishes', async () => {
			await click(wrap(props));

			expect(studio.action).toHaveBeenCalledExactlyOnceWith(
				...savedHistory('tanz', { previousSlugs: ['tanz-alt', 'tanz'] }),
			);
			expect(calls).toStrictEqual(['patch', 'publish']);
		});

		// The publish on the server takes the draft as it is stored there, so the history has to be
		// saved before the original action sends its publish.
		it('publishes only once the history is saved', async () => {
			const saved = Promise.withResolvers<{ transactionId: string }>();
			studio.action.mockReturnValue(saved.promise);

			const clicked = click(wrap(props));
			await vi.waitFor(() => {
				expect(studio.action).toHaveBeenCalledOnce();
			});

			expect(originalOnHandle).not.toHaveBeenCalled();

			saved.resolve({ transactionId: 'tx' });
			await clicked;

			expect(originalOnHandle).toHaveBeenCalledOnce();
		});

		it('still publishes and names the former slugs when the history cannot be saved', async () => {
			const error = new Error('forbidden');
			studio.action.mockRejectedValue(error);
			const warn = vi.spyOn(console, 'warn').mockReturnValue();

			await click(wrap(props));

			expect(originalOnHandle).toHaveBeenCalledOnce();
			expect(studio.pushToast).toHaveBeenCalledExactlyOnceWith(
				expect.objectContaining({
					description: 'Bitte unter „Frühere Slugs“ von Hand eintragen.',
					status: 'warning',
				}),
			);
			expect(warn).toHaveBeenCalledWith(expect.any(String), error);
		});

		it('needs no department lookup', async () => {
			await click(wrap(props));

			expect(studio.fetch).not.toHaveBeenCalled();
		});

		it('names the former slugs when the history of a department cannot be worked out', async () => {
			vi.spyOn(console, 'warn').mockReturnValue();
			const broken = createProps({
				draft: {
					_id: 'drafts.tanz',
					previousSlugs: 'tanz-alt',
					slug: { current: 'tanzen' },
				} as never,
				id: 'tanz',
				published: { _id: 'tanz', slug: { current: 'tanz' } } as never,
				type: 'department',
			});

			await click(wrap(broken));

			expect(calls).toStrictEqual(['publish']);
			expect(studio.pushToast).toHaveBeenCalledExactlyOnceWith(
				expect.objectContaining({
					description: 'Bitte unter „Frühere Slugs“ von Hand eintragen.',
					status: 'warning',
				}),
			);
		});

		it('only publishes when the slug stays', async () => {
			const unchanged = createProps({
				draft: { _id: 'drafts.tanz', slug: { current: 'tanz' } } as never,
				id: 'tanz',
				published: { _id: 'tanz', slug: { current: 'tanz' } } as never,
				type: 'department',
			});

			await click(wrap(unchanged));

			expect(calls).toStrictEqual(['publish']);
		});
	});

	describe('for a news article', () => {
		const props = createProps({
			draft: { _id: 'drafts.jhv', slug: { current: 'einladung-jhv-2026' } } as never,
			id: 'jhv',
			published: { _id: 'jhv', slug: { current: 'Einladung-JHV-2026' } } as never,
			type: 'news.article',
		});

		it('remembers the published slug before it publishes', async () => {
			await click(wrap(props));

			expect(studio.action).toHaveBeenCalledExactlyOnceWith(
				...savedHistory('jhv', { previousSlugs: ['Einladung-JHV-2026'] }),
			);
			expect(calls).toStrictEqual(['patch', 'publish']);
			expect(studio.fetch).not.toHaveBeenCalled();
		});

		it('names the former slugs when the history cannot be worked out', async () => {
			vi.spyOn(console, 'warn').mockReturnValue();
			const broken = createProps({
				draft: {
					_id: 'drafts.jhv',
					previousSlugs: 'kaputt',
					slug: { current: 'einladung-jhv-2026' },
				} as never,
				id: 'jhv',
				published: { _id: 'jhv', slug: { current: 'Einladung-JHV-2026' } } as never,
				type: 'news.article',
			});

			await click(wrap(broken));

			expect(calls).toStrictEqual(['publish']);
			expect(studio.pushToast).toHaveBeenCalledExactlyOnceWith(
				expect.objectContaining({
					description: 'Bitte unter „Frühere Slugs“ von Hand eintragen.',
					status: 'warning',
				}),
			);
		});
	});

	describe('for a news category', () => {
		it('remembers the published slug before it publishes', async () => {
			await click(
				wrap(
					createProps({
						draft: { _id: 'drafts.jedermaenner', slug: { current: 'jedermaenner' } } as never,
						id: 'jedermaenner',
						published: { _id: 'jedermaenner', slug: { current: 'jedermanner' } } as never,
						type: 'news.category',
					}),
				),
			);

			expect(studio.action).toHaveBeenCalledExactlyOnceWith(
				...savedHistory('jedermaenner', { previousSlugs: ['jedermanner'] }),
			);
			expect(calls).toStrictEqual(['patch', 'publish']);
		});
	});

	describe('for a type without a slug history', () => {
		it('only publishes', async () => {
			await click(
				wrap(
					createProps({
						draft: { _id: 'drafts.anna', slug: { current: 'anna' } } as never,
						id: 'anna',
						published: { _id: 'anna', slug: { current: 'anne' } } as never,
						type: 'person',
					}),
				),
			);

			expect(studio.action).not.toHaveBeenCalled();
			expect(calls).toStrictEqual(['publish']);
		});
	});

	describe('for a group', () => {
		const movedGroup = createProps({
			draft: {
				...publishedGroup,
				_id: 'drafts.yoga',
				department: { _ref: 'weitere-sportarten' },
			} as never,
			published: publishedGroup as never,
		});

		it('remembers the old path before it publishes', async () => {
			await click(wrap(movedGroup));

			expect(studio.action).toHaveBeenCalledExactlyOnceWith(
				...savedHistory('yoga', { previousPaths: ['kurse/yoga'] }),
			);
			expect(calls).toStrictEqual(['patch', 'publish']);
		});

		it('looks up both departments in one request for the published values', async () => {
			await click(wrap(movedGroup));

			expect(studio.fetch).toHaveBeenCalledExactlyOnceWith(
				'*[_id in $ids]{ _id, "slug": slug.current }',
				{ ids: ['kurse', 'weitere-sportarten'] },
				{ perspective: 'published', timeout: 5000 },
			);
		});

		it('looks the departments up again when only the slug of a group changes', async () => {
			const renamed = createProps({
				draft: { ...publishedGroup, _id: 'drafts.yoga', slug: { current: 'hatha-yoga' } } as never,
				published: publishedGroup as never,
			});

			await click(wrap(renamed));

			expect(studio.fetch).toHaveBeenCalledOnce();
			expect(studio.action).toHaveBeenCalledExactlyOnceWith(
				...savedHistory('yoga', { previousPaths: ['kurse/yoga'] }),
			);
		});

		it('keeps the paths it knew before', async () => {
			const withHistory = createProps({
				draft: {
					...publishedGroup,
					_id: 'drafts.yoga',
					department: { _ref: 'weitere-sportarten' },
					previousPaths: ['fitness/yoga'],
				} as never,
				published: publishedGroup as never,
			});

			await click(wrap(withHistory));

			expect(studio.action).toHaveBeenCalledExactlyOnceWith(
				...savedHistory('yoga', { previousPaths: ['fitness/yoga', 'kurse/yoga'] }),
			);
		});

		it('only publishes when the path stays', async () => {
			const unchanged = createProps({
				draft: { ...publishedGroup, _id: 'drafts.yoga' } as never,
				published: publishedGroup as never,
			});

			await click(wrap(unchanged));

			expect(calls).toStrictEqual(['publish']);
		});

		it('looks nothing up when the department and the slug stay', async () => {
			const unchanged = createProps({
				draft: { ...publishedGroup, _id: 'drafts.yoga' } as never,
				published: publishedGroup as never,
			});

			await click(wrap(unchanged));

			expect(studio.fetch).not.toHaveBeenCalled();
		});

		it('publishes a new group without looking anything up', async () => {
			await click(wrap(createProps({ draft: { ...publishedGroup, _id: 'drafts.yoga' } as never })));

			expect(studio.fetch).not.toHaveBeenCalled();
			expect(calls).toStrictEqual(['publish']);
		});

		it('still publishes when the departments cannot be looked up', async () => {
			studio.fetch.mockRejectedValue(new Error('offline'));
			vi.spyOn(console, 'warn').mockReturnValue();

			await click(wrap(movedGroup));

			expect(calls).toStrictEqual(['publish']);
		});

		it('tells the editor to fill in the former address by hand when the lookup fails', async () => {
			const error = new Error('offline');
			studio.fetch.mockRejectedValue(error);
			const warn = vi.spyOn(console, 'warn').mockReturnValue();

			await click(wrap(movedGroup));

			expect(studio.pushToast).toHaveBeenCalledExactlyOnceWith(
				expect.objectContaining({
					description: 'Bitte unter „Frühere Adressen“ von Hand eintragen.',
					status: 'warning',
					title: 'Die frühere Adresse konnte nicht gespeichert werden.',
				}),
			);
			expect(warn).toHaveBeenCalledWith(expect.any(String), error);
		});

		it('says nothing when the history was saved', async () => {
			const warn = vi.spyOn(console, 'warn').mockReturnValue();

			await click(wrap(movedGroup));

			expect(studio.pushToast).not.toHaveBeenCalled();
			expect(warn).not.toHaveBeenCalled();
		});

		it('still publishes when a department has no slug', async () => {
			studio.fetch.mockResolvedValue([
				{ _id: 'kurse', slug: 'kurse' },
				{ _id: 'weitere-sportarten', slug: null },
			]);

			await click(wrap(movedGroup));

			expect(calls).toStrictEqual(['patch', 'publish']);
		});

		// A reference may point at a department that is only a draft, which the published perspective
		// does not return. The old address has to be recorded now, because the editors have no way to
		// know what it was once the group is published.
		it('remembers the old path when the group moves into a department that is only a draft', async () => {
			studio.fetch.mockResolvedValue([{ _id: 'kurse', slug: 'kurse' }]);

			await click(wrap(movedGroup));

			expect(studio.action).toHaveBeenCalledExactlyOnceWith(
				...savedHistory('yoga', { previousPaths: ['kurse/yoga'] }),
			);
			expect(calls).toStrictEqual(['patch', 'publish']);
		});

		it('publishes once when the button is clicked again while the departments load', async () => {
			const action = wrap(movedGroup);

			await Promise.all([click(action), click(action)]);

			expect(originalOnHandle).toHaveBeenCalledOnce();
		});

		it('can be clicked again after the first click has been handled', async () => {
			const action = wrap(movedGroup);

			await click(action);
			await click(action);

			expect(originalOnHandle).toHaveBeenCalledTimes(2);
		});
	});
});

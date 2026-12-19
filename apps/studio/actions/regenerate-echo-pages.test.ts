import type { DocumentActionProps } from 'sanity';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { RegenerateEchoPagesAction } from './regenerate-echo-pages';

const studio = vi.hoisted(() => ({ action: vi.fn(), pushToast: vi.fn() }));

// The action only needs the client and the toasts of the studio. Calling the component as a plain
// function is enough once those hooks are replaced, because it renders nothing itself.
vi.mock(import('sanity'), async (importOriginal) => ({
	...(await importOriginal()),
	useClient: (() => ({ action: studio.action })) as never,
}));

vi.mock(import('@sanity/ui/toast'), () => ({
	useToast: (() => ({ push: studio.pushToast })) as never,
}));

function createProps(documents: Partial<DocumentActionProps>): DocumentActionProps {
	return {
		draft: null,
		id: 'echo-2025',
		published: null,
		type: 'echo.issue',
		...documents,
	} as DocumentActionProps;
}

/**
 * Clicks the button of the action and waits until the click has been handled.
 *
 * @param props - The props the studio hands the action.
 */
async function click(props: DocumentActionProps): Promise<void> {
	// The studio ignores what `onHandle` returns, but the action returns the promise of its click.
	const onHandle = RegenerateEchoPagesAction(props).onHandle as (() => Promise<void>) | undefined;
	await onHandle?.();
}

const withPdf = { _id: 'echo-2025', pdf: { asset: { _ref: 'file-abc-pdf' } } };

describe('regenerate echo pages action', () => {
	beforeEach(() => {
		studio.action.mockReset().mockResolvedValue({ transactionId: 'tx' });
		studio.pushToast.mockReset();
	});

	afterEach(() => {
		// Puts `console.warn` back, which the test of a failed request silences.
		vi.restoreAllMocks();
	});

	it('unsets the render state of the draft, which hands the document back to the render webhook', async () => {
		await click(createProps({ draft: withPdf as never }));

		expect(studio.action).toHaveBeenCalledExactlyOnceWith({
			actionType: 'sanity.action.document.edit',
			draftId: 'drafts.echo-2025',
			patch: { unset: ['render'] },
			publishedId: 'echo-2025',
		});
	});

	it('reads the published document when there is no draft', () => {
		const action = RegenerateEchoPagesAction(createProps({ published: withPdf as never }));

		expect(action).toMatchObject({ disabled: false, label: 'Seiten neu erzeugen' });
	});

	it('stays disabled without a PDF', () => {
		const action = RegenerateEchoPagesAction(createProps({}));

		expect(action).toMatchObject({ disabled: true, title: 'Zuerst eine PDF hochladen' });
	});

	it('tells the editor when the render state cannot be removed', async () => {
		const error = new Error('forbidden');
		studio.action.mockRejectedValue(error);
		const warn = vi.spyOn(console, 'warn').mockReturnValue();

		await click(createProps({ draft: withPdf as never }));

		expect(studio.pushToast).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({
				status: 'error',
				title: 'Die Seiten konnten nicht neu erzeugt werden.',
			}),
		);
		expect(warn).toHaveBeenCalledWith(expect.any(String), error);
	});

	it('says nothing when the render state was removed', async () => {
		await click(createProps({ draft: withPdf as never }));

		expect(studio.pushToast).not.toHaveBeenCalled();
	});
});

import { useToast } from '@sanity/ui/toast';
import { RiRefreshLine } from 'react-icons/ri';
import type { DocumentActionDescription, DocumentActionProps } from 'sanity';
import { getDraftId, useClient } from 'sanity';

import { settle } from '@tsgi-web/shared';

import { getRegenerateState } from './get-regenerate-state';

const API_VERSION = '2026-10-01';

/**
 * Removes `render` from the document. The render webhook only fires while `render.source` differs
 * from the PDF, so this hands the document back to the render route: for a failed run, or one that
 * never finished because the platform cut it off.
 *
 * @param props - The document action props from the studio.
 * @returns The action description.
 */
function RegenerateEchoPagesAction(props: DocumentActionProps): DocumentActionDescription {
	const client = useClient({ apiVersion: API_VERSION });
	const toast = useToast();
	const { disabled, title } = getRegenerateState(props.draft ?? props.published);

	return {
		disabled,
		icon: RiRefreshLine,
		label: 'Seiten neu erzeugen',
		onHandle: async () => {
			// The edit lands on the draft and creates it from the published document when there is
			// none, as an edit in the studio does. The studio reports nothing about a request of its
			// client, so a failure is the action's to tell.
			const outcome = await settle(
				client.action({
					actionType: 'sanity.action.document.edit',
					draftId: getDraftId(props.id),
					patch: { unset: ['render'] },
					publishedId: props.id,
				}),
			);
			if (!outcome.ok) {
				console.warn('The render state could not be removed', outcome.error);
				toast.push({
					closable: true,
					description: 'Bitte später noch einmal versuchen.',
					status: 'error',
					title: 'Die Seiten konnten nicht neu erzeugt werden.',
				});
			}
		},
		title,
	};
}

export { RegenerateEchoPagesAction };

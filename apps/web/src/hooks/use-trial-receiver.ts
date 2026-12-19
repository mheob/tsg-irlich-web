import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { TRIAL_MESSAGE_DEFAULT } from '@/constants/join';
import { useSearchParam } from '@/hooks/use-search-param';
import type { ContactFormData } from '@/lib/validations/contact-form';
import type { ContactPageQueryResult } from '@/types/sanity.types.generated';
import { toTrialReceiver, TRIAL_GROUP_PARAM } from '@/utils/trial';

/** The groups a trial request may go to, a path and a title, never an address (WEB-423). */
type TrialGroups = NonNullable<ContactPageQueryResult>['trialGroups'];

/**
 * Preselects the group a trial button of a group page names in the address (`?gruppe=<path>`) as
 * the receiver of the contact form, and starts an empty message with the text of a trial request.
 * The address is only known in the browser, after hydration, so the preselection cannot be a
 * default value of the form. A message the visitor typed once the form had loaded stays; text typed
 * before hydration is lost anyway, as react-hook-form resets its fields then.
 *
 * @param form - The contact form.
 * @param trialGroups - The groups the contact page knows; a path that none has changes nothing.
 * @param trialMessage - The message a trial request starts with; unset falls back to the default.
 * @returns The group as an item of the receiver select, or `undefined` without one.
 */
function useTrialReceiver(
	form: UseFormReturn<ContactFormData>,
	trialGroups: TrialGroups | undefined,
	trialMessage: null | string | undefined,
): ReceiverItem | undefined {
	const trialPath = useSearchParam(TRIAL_GROUP_PARAM);
	const trialGroup = trialGroups?.find((group) => group.path === trialPath);
	const value = trialGroup ? toTrialReceiver(trialGroup.path) : undefined;
	const message = trialMessage ?? TRIAL_MESSAGE_DEFAULT;

	useEffect(() => {
		if (!value) {
			return;
		}

		form.setValue('receiver', value);

		if (!form.getValues('message')) {
			form.setValue('message', message);
		}
	}, [form, message, value]);

	return trialGroup && value ? { label: trialGroup.title, value } : undefined;
}

/** An entry of the receiver select of the contact form. */
interface ReceiverItem {
	label: string;
	value: string;
}

export { type ReceiverItem, useTrialReceiver };

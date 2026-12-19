'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Mail, MessagesSquare, RotateCcw, UserRound, UsersRound } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { settle } from '@tsgi-web/shared';

import { sendContactForm } from '@/actions/send-contact-form';
import { Button } from '@/components/ui/button';
import { InputWithLabel } from '@/components/ui/input-with-label';
import { SectionHeader } from '@/components/ui/section-header';
import { SelectWithLabel } from '@/components/ui/select';
import { TextareaWithLabel } from '@/components/ui/textarea';
import { ErrorAlert, Form, FormField, SuccessAlert } from '@/components/with-logic/form';
import { CONTACT_FORM_ID, CONTACT_FORM_TITLE } from '@/constants/contact-form';
import { useIsHydrated } from '@/hooks/use-is-hydrated';
import { type ReceiverItem, useTrialReceiver } from '@/hooks/use-trial-receiver';
import type { ContactFormData } from '@/lib/validations/contact-form';
import { contactFormSchema, contactFormWithReceiverSchema } from '@/lib/validations/contact-form';
import type { ResolvedImage } from '@/types/image.types';
import type { ContactPageQueryResult } from '@/types/sanity.types.generated';

import { PrivacyField } from '../with-logic/form/privacy-field';

/** The receivers the contact page offers: a key and a name, never an address (WEB-410). */
type ContactReceivers = NonNullable<ContactPageQueryResult>['content']['receiver'];

/** The groups a trial request may go to, a path and a title, never an address (WEB-423). */
type TrialGroups = NonNullable<ContactPageQueryResult>['trialGroups'];

/**
 * Lists the receivers of the select: the group a trial button of a group page sent the visitor
 * for, first, then the receivers of the contact page.
 *
 * @param receiver - The receivers of the contact page.
 * @param trialReceiver - The group of the address, if it names one the page knows.
 * @returns The items of the select.
 */
function mapSelectItems(
	receiver: ContactReceivers | undefined,
	trialReceiver: ReceiverItem | undefined,
): ReceiverItem[] {
	const items =
		receiver?.map(({ _key, name }) => ({
			label: name,
			value: _key,
		})) ?? [];

	return trialReceiver ? [trialReceiver, ...items] : items;
}

type SubmitResult = null | { error: string; success: false } | { success: true };

interface ContactFormProps {
	/** The three round images next to the form, large, medium and small; a missing one leaves its place empty. */
	images: readonly (ResolvedImage | undefined)[];
	/**
	 * Whether the title is a heading, which it is by default. A page whose `h1` already reads the
	 * same (`/kontakt`) turns it off, and the title keeps its look as plain text.
	 */
	isTitleHeading?: boolean;
	receiver?: ContactReceivers;
	/**
	 * The groups a trial button of a group page may name in the address (`?gruppe=<path>`). The
	 * one it names becomes the preselected receiver; without one the form stays as it is.
	 */
	trialGroups?: TrialGroups;
	/** The message a trial request starts with; empty falls back to the default. */
	trialMessage?: null | string;
}

export function ContactForm({
	images,
	isTitleHeading = true,
	receiver,
	trialGroups,
	trialMessage,
}: Readonly<ContactFormProps>) {
	const [large, medium, small] = images;
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitResult, setSubmitResult] = useState<SubmitResult>(null);
	const isHydrated = useIsHydrated();

	const titleLevel = isTitleHeading ? 'h2' : 'div';
	// The receivers of the page decide whether picking one is mandatory. A group of a trial request
	// is only known after hydration and is preselected anyway.
	const hasPageReceivers = (receiver?.length ?? 0) > 0;

	const form = useForm<ContactFormData>({
		defaultValues: {
			email: '',
			message: '',
			name: '',
			privacy: undefined,
			receiver: undefined,
		},
		resolver: zodResolver(hasPageReceivers ? contactFormWithReceiverSchema : contactFormSchema),
	});

	const trialReceiver = useTrialReceiver(form, trialGroups, trialMessage);
	const selectItems = mapSelectItems(receiver, trialReceiver);
	const hasReceiverSelect = selectItems.length > 0;

	const onSubmit = async (values: ContactFormData) => {
		setIsSubmitting(true);
		setSubmitResult(null);

		const outcome = await settle(
			sendContactForm({
				email: values.email,
				message: values.message,
				name: values.name,
				privacy: values.privacy,
				receiver: values.receiver ?? undefined,
			}),
		);

		setIsSubmitting(false);

		if (!outcome.ok) {
			setSubmitResult({
				error: 'Verbindungsfehler. Bitte versuche es später erneut.',
				success: false,
			});
			return;
		}

		const result = outcome.value;

		if (result?.serverError || result?.validationErrors) {
			setSubmitResult({
				error: result.serverError ?? 'Ein Fehler ist aufgetreten',
				success: false,
			});
			return;
		}

		setSubmitResult({ success: true });
		form.reset();
	};

	const onReset = () => {
		form.reset();
		setSubmitResult(null);
	};

	return (
		<section className="md:bg-background-low-contrast md:py-32" id={CONTACT_FORM_ID}>
			<div className="container bg-background">
				<div className="py-10 md:flex md:flex-row-reverse md:rounded-lg md:py-24">
					{submitResult?.success ? (
						<div className="flex-1">
							<SectionHeader
								className="mb-10"
								isCenteredOnDesktop={false}
								level={titleLevel}
								title={CONTACT_FORM_TITLE}
								isCentered
							/>
							<SuccessAlert />
							<Button className="mt-10" disabled={isSubmitting} onClick={onReset}>
								<RotateCcw className="mr-2 mb-1 inline size-5" /> Erneute Anfrage stellen
							</Button>
						</div>
					) : (
						<>
							{/* Shown from `lg` only, where every circle has a fixed size: `sizes` names it. */}
							<div className="hidden lg:relative lg:block lg:w-1/2">
								{large && (
									<div className="absolute top-0 right-0 grid size-60 place-content-center rounded-full bg-secondary lg:size-80">
										<Image
											alt={large.alt}
											className="rounded-full"
											sizes="20rem"
											src={large.src}
											fill
										/>
									</div>
								)}

								{medium && (
									<div className="absolute top-[42%] right-[calc(60%-8rem)] grid size-64 place-content-center rounded-full bg-secondary">
										<Image
											alt={medium.alt}
											className="rounded-full"
											sizes="16rem"
											src={medium.src}
											fill
										/>
									</div>
								)}

								{small && (
									<div className="absolute right-[calc(30%-8rem)] bottom-0 grid size-52 place-content-center rounded-full bg-secondary">
										<Image
											alt={small.alt}
											className="rounded-full"
											sizes="13rem"
											src={small.src}
											fill
										/>
									</div>
								)}
							</div>

							<Form {...form}>
								{/* Until hydration the submit button is disabled, so the browser never sends the form
								    itself; `post` keeps the entries out of the URL should it ever do so. `noValidate`
								    leaves the checks to the schema, which names what is wrong in German. */}
								<form
									className="flex-1"
									method="post"
									onSubmit={form.handleSubmit(onSubmit)}
									noValidate
								>
									<SectionHeader
										isCenteredOnDesktop={false}
										level={titleLevel}
										title={CONTACT_FORM_TITLE}
										isCentered
									/>

									<div className="mt-10 flex flex-col gap-10 md:mt-20">
										<FormField
											render={({ field }) => (
												<InputWithLabel
													aria-required="true"
													autoComplete="name"
													field={field}
													placeholder="Max Mustermann"
												>
													<UserRound /> Name
												</InputWithLabel>
											)}
											control={form.control}
											name="name"
										/>

										<FormField
											render={({ field }) => (
												<InputWithLabel
													aria-required="true"
													autoComplete="email"
													field={field}
													placeholder="max@mustermann.de"
													type="email"
												>
													<Mail /> E-Mail
												</InputWithLabel>
											)}
											control={form.control}
											name="email"
										/>

										{hasReceiverSelect && (
											<FormField
												render={({ field }) => (
													<SelectWithLabel
														field={{ ...field, value: field.value ?? '' }}
														placeholder="Wähle eine Empfängergruppe"
														required
														selectItems={selectItems}
														wrapperClassName="w-full"
													>
														<UsersRound /> Empfänger
													</SelectWithLabel>
												)}
												control={form.control}
												name="receiver"
											/>
										)}

										<FormField
											render={({ field }) => (
												<TextareaWithLabel
													aria-required="true"
													description="Wenn du einen Rückruf wünschst, schreib uns deine Telefonnummer in die Nachricht."
													field={field}
													placeholder="Hallo liebes Team von der TSG Irlich! Ich wende mich mit folgendem Anliegen an euch..."
												>
													<MessagesSquare /> Nachricht
												</TextareaWithLabel>
											)}
											control={form.control}
											name="message"
										/>

										<PrivacyField form={form} />

										{submitResult?.error && <ErrorAlert error={submitResult.error} />}

										<Button
											className="mt-5"
											disabled={isSubmitting || !isHydrated}
											type="submit"
											fullWidth
										>
											{isSubmitting ? (
												<>
													<Loader2 className="mr-2 inline size-6 animate-spin" /> Wird gesendet...
												</>
											) : (
												'Kontaktiere uns'
											)}
										</Button>
									</div>
								</form>
							</Form>
						</>
					)}
				</div>
			</div>
		</section>
	);
}

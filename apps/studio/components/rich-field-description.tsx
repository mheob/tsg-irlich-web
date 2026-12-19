import { Stack } from '@sanity/ui';
import type { ComponentType, JSX, ReactNode } from 'react';
import type { StringInputProps } from 'sanity';

/**
 * Builds the input of a string field whose description needs more than text, such as a link. The
 * schema's `description` only takes a string, so the description sits in the input instead: the
 * studio draws the field with its title as usual, and this puts the description between the title
 * and the studio's own input.
 *
 * @param description - The description, usually a muted `Text` with a link.
 * @returns The input component, for `components.input` of the field.
 */
export function withRichDescription(description: ReactNode): ComponentType<StringInputProps> {
	return function RichDescriptionInput(props: Readonly<StringInputProps>): JSX.Element {
		return (
			<Stack gap={3}>
				{description}
				{props.renderDefault(props)}
			</Stack>
		);
	};
}

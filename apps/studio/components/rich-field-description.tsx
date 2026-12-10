import type { ComponentType, JSX, ReactNode } from 'react';
import type { StringFieldProps } from 'sanity';
import { FormField } from 'sanity';

export function withRichDescription(description: ReactNode): ComponentType<StringFieldProps> {
	return function RichDescriptionField(props: Readonly<StringFieldProps>): JSX.Element {
		const { inputId, level, path, renderDefault, title, validation } = props;

		return (
			// `FormField` is deprecated in Studio 6.28 with the same remark as `useDocumentOperation`; it moves with the Studio 7 upgrade.
			// oxlint-disable-next-line typescript/no-deprecated
			<FormField
				description={description}
				inputId={inputId}
				level={level}
				path={path}
				title={title}
				validation={validation}
			>
				{renderDefault({ ...props, description: undefined, title: undefined })}
			</FormField>
		);
	};
}

import { defineField } from 'sanity';

/** How the banner of every page except home treats its image, for the field description. */
const LANDSCAPE_HERO_DESCRIPTION =
	'Querformat. Das Banner zeigt je nach Bildschirm nur einen Teil des Bildes, der Hotspot bestimmt, welcher Teil sichtbar bleibt. Ohne eigenes Open-Graph-Bild dient es auch als Vorschaubild beim Teilen.';

/**
 * The hero image of a single page, shown at the top of the page next to its title. It is required
 * unless the page falls back to the image of another page; then an image the editors add still has
 * to carry a file.
 *
 * @param description - Tells the editors what kind of image the page needs and where else it appears.
 * @param options - How the field validates.
 * @param options.isRequired - Whether the page needs its own image; `false` for a page with a fallback.
 * @returns The `heroImage` field in the general group.
 */
function getHeroImageField(
	description: string,
	{ isRequired = true }: Readonly<{ isRequired?: boolean }> = {},
): ReturnType<typeof defineField> {
	return defineField({
		description,
		group: 'general',
		name: 'heroImage',
		title: 'Hero-Bild',
		type: 'extendedImage',
		validation: (Rule) =>
			isRequired
				? Rule.required().assetRequired().error('Das Hero-Bild ist erforderlich')
				: Rule.assetRequired().error('Das Hero-Bild braucht eine Bilddatei'),
	});
}

export { getHeroImageField, LANDSCAPE_HERO_DESCRIPTION };

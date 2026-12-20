import type { Metadata } from 'next';

import { EchoArchive } from './_shared/echo-archive';
import { getEchoArchiveMetadata } from './_shared/echo-archive-metadata';

/*
 * The first page of the archive. It reads no search parameters, so it is cached; `seite/[page]`
 * serves the later pages under their own path.
 */

export async function generateMetadata(): Promise<Metadata> {
	return getEchoArchiveMetadata(1);
}

export default function EchoArchivePage() {
	return <EchoArchive currentPage={1} />;
}

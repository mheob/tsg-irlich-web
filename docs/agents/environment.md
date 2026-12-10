# Environment variables

Read this when you add or rename an environment variable. A new variable has to be added to the list below, to the app's own env schema (`apps/web/src/lib/env.ts`, `apps/studio/env.ts`) and to the root `turbo.json` (`globalEnv` or the matching task), otherwise Turbo hides it from the build.

**Studio (.env)**:

- `SANITY_API_DATASET`
- `SANITY_API_PROJECT_ID`
- `SANITY_API_READ_TOKEN`
- `SANITY_API_VERSION`
- `SANITY_API_WRITE_TOKEN`
- `SANITY_STUDIO_PREVIEW_URL` (website shown in the presentation tool, defaults to `http://localhost:3000`)

**Web (.env.local)**:

- `CRON_SECRET` (bearer token of the clean-up cron `/api/forms/cleanup`; only needed in the Vercel project's Production environment, because Vercel runs cron jobs for production deployments only)
- `LINEAR_API_KEY`
- `LINEAR_TEAM_ID`
- `NEXT_PUBLIC_SANITY_API_VERSION`
- `NEXT_PUBLIC_SANITY_DATASET`
- `NEXT_PUBLIC_SANITY_PROJECT_ID`
- `NEXT_PUBLIC_SANITY_STUDIO_URL`
- `RESEND_API_KEY`
- `SANITY_API_READ_TOKEN`
- `SANITY_API_WRITE_TOKEN`
- `SANITY_ECHO_RENDER_SECRET`
- `SANITY_REVALIDATE_SECRET`
- `VERCEL_OIDC_TOKEN`
- `VERCEL_PROJECT_PRODUCTION_URL`

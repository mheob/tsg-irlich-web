# Deployment (Vercel)

Read this when you touch `vercel.json`, the Node version, the Vercel projects or the CI checks that run on deployments.

- Two Vercel projects deploy from this repository: `tsg-irlich-web` (Root Directory `apps/web`) and `tsg-irlich-web-studio` (`apps/studio`). `next` deploys to the `staging` environment, `main` to production.
- Vercel takes the Node.js version from `engines.node` in the `package.json` of the project's Root Directory, not from the root `package.json`, and only falls back to the version in the project settings when that field is missing. That is why `apps/web/package.json` and `apps/studio/package.json` repeat the range of the root `package.json`, so the version moves with the branch instead of switching every deployment at once. A Node upgrade changes all three together with `.node-version` (read by the CI workflows and the screenshot container) and `@types/node` in the catalog.
- A project builds only when a commit affects it. The `ignoreCommand` in each app's `vercel.json` decides it with `turbo query affected`; how it works, why it is written that way and what a canceled deployment means for the required checks is in [`../decisions/vercel-ignore-command.md`](../decisions/vercel-ignore-command.md). Vercel caps the command at 256 characters.
- A dependency between workspace packages has to be declared in the dependent package's `package.json`, otherwise neither Vercel's "Skip unaffected projects" nor the `ignoreCommand` sees it.
- To build a skipped deployment anyway, redeploy it in the dashboard with "Use project's Ignore Build Step" unchecked.

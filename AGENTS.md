# AGENTS.md

Guidance for coding agents in this repository. It is the TSG Irlich website: a Next.js frontend and a Sanity Studio for a German sports club, in a pnpm and Turbo monorepo (`apps/web`, `apps/studio`, `packages/email`, `packages/pdf-pages`, `packages/shared`).

Each app carries its own guide with the details that only apply there. The guide stays short and points to area files in `docs/agents/web/` and `docs/agents/studio/`; put new area detail there.

- [`apps/web/AGENTS.md`](apps/web/AGENTS.md) — routes, data fetching, preview, forms
- [`apps/studio/AGENTS.md`](apps/studio/AGENTS.md) — schemas, desk structure, presentation tool

## Commands

Run these from the repository root; they fan out to the workspaces through Turbo. The per-app commands are in the app's own `AGENTS.md`.

```bash
pnpm run dev                  # all apps (dev:email for the React Email preview)
pnpm run build                # build:affected for the affected packages only
pnpm run lint                 # lint:fix autofixes, lint:affected, lint:root
pnpm run format               # oxfmt (format:check only verifies)
pnpm run knip                 # unused files, exports, dependencies, catalog entries
pnpm run typecheck
pnpm run test                 # test:affected, test:coverage (lcov per workspace)
pnpm run test:e2e             # Playwright, apps/web, fully mocked
pnpm run extract-types        # Sanity schema out of the studio
pnpm run typegen:sanity       # Sanity types for the web app
pnpm run typegen:routes       # Next.js route types
pnpm run cve                  # cve-lite audit
```

## Golden rules

### Monorepo

- Every external dependency resolves through the default catalog in `pnpm-workspace.yaml`; manifests reference it with `catalog:`. `catalogMode: strict` makes `pnpm add` / `vp add` write new dependencies there. Only workspace packages stay on `workspace:*`. The four Vite+ toolchain entries (`vite`, `vite-plus`, `vitest`, `@vitest/coverage-v8`) are re-pinned by `vp migrate`, not by hand.
- A dependency between workspace packages has to be declared in the dependent package's `package.json`, otherwise Turbo and Vercel do not see it.
- A new environment variable goes into the root `turbo.json` too (`globalEnv` or the matching task), otherwise Turbo hides it from the build.
- After a schema change run `pnpm run extract-types && pnpm run typegen:sanity` from the root.
- `typecheck` runs without incremental mode on purpose; do not "speed it up".

### Code

- Server components by default, `'use client'` only where needed.
- Function declarations (not `const`) for React components, named exports, TypeScript interfaces at the end of the file. Wrap a component's props in `Readonly<…>` (Sonar's `typescript:S6759` has no oxlint counterpart).
- Files in kebab-case (`.tsx` for components, `.ts` for utilities); camelCase for variables and functions, PascalCase for types and components, CONSTANT_CASE for constants; booleans read like `isLoading`, `hasError`.
- **No `try`/`catch`/`finally` in components or hooks**: the React Compiler bails out on a `finally` block. Await with `settle()` from `@tsgi-web/shared` and branch on `outcome.ok`.
- Base UI composition: use the `render` prop, never `asChild`. A link never goes through Base UI's `Button` (use `ButtonLink`). A server component passed through `render` gets its children inside that element. State is in bare data attributes, not `data-state="…"`. `shadcn add` output is a starting point, never a drop-in.
- Tests: import `describe`/`it`/`expect`/`vi` from `vite-plus/test`; mock external services at the `fetch` boundary; coverage thresholds are a ratchet, raise them, never lower them to make a run pass.
- A rule that misfires in Sonar is switched off in `sonar-project.properties`, never through "Accept" or "False positive" in the Sonar UI.

### Sanity

- `defineField()` for every field, `defineType()` for every type; `defineField`, `defineType`, `defineArrayMember` come from `sanity`. Icons from `react-icons/ri` or `@sanity/icons`. Titles and descriptions are German, for the editors. Follow the existing schema folder structure.
- Every GROQ query is exported as a constant from `defineQuery` (`next-sanity`), camelCase with the suffix `Query`. Do not expand images unless explicitly needed. Reusable fragments are plain `/* groq */` template strings in `apps/web/src/lib/sanity/queries/index.ts`.
- The news, department and group routes are previewable through draft mode and the studio's presentation tool; the site search reads `searchPage`, `searchTerms` and `searchSite()`. Read both app guides and the area files they point to before touching either.

## Where the details live

- Read [`docs/agents/ui-components.md`](docs/agents/ui-components.md) when you add or change a component in `components/ui/` or compose Base UI parts.
- Read [`docs/agents/tooling.md`](docs/agents/tooling.md) when you touch `vite.config.ts`, `knip.config.ts`, `lefthook.yml`, the root `tsconfig.json` or `scripts/` (`db:sync`).
- Read [`docs/agents/testing.md`](docs/agents/testing.md) when you write tests, change a `vitest.config.ts`, the e2e suite, Lighthouse or a coverage threshold.
- Read [`docs/agents/sonarqube.md`](docs/agents/sonarqube.md) when you touch `sonar-project.properties` or a Sonar finding blocks a pull request.
- Read [`docs/agents/deployment.md`](docs/agents/deployment.md) when you touch `vercel.json`, the Node version or the Vercel projects.
- Read [`docs/agents/environment.md`](docs/agents/environment.md) when you add or rename an environment variable.
- Read [`docs/decisions/`](docs/decisions/) for the reasoning behind a rule (`ignoreCommand`, `typecheck`, Sonar suppressions).

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

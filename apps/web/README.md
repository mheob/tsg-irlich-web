# TSG Irlich Website

Next.js 16 frontend application for TSG Irlich, a German sports club. Built with TypeScript, Tailwind CSS, Shadcn UI, and Sanity CMS.

## Overview

This is the main web application for the TSG Irlich website, featuring:

- **Next.js 16** with App Router architecture
- **Server Components** by default for optimal performance
- **Sanity CMS** integration for content management
- **TypeScript** for type safety
- **Tailwind CSS** for styling
- **Shadcn UI** component patterns on **Base UI** primitives
- **React Hook Form** + **Zod** for form validation
- **Next Safe Action** for type-safe server actions

## Getting Started

### Prerequisites

- **Node.js** 26.x
- **pnpm** 12.x (package manager)
- Environment variables configured (see [Environment Variables](#environment-variables))

### Installation

From the monorepo root:

```bash
pnpm install
```

### Development

Start the development server:

```bash
# From monorepo root (recommended)
pnpm run dev

# Or from this directory
cd apps/web
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## Available Scripts

| Script           | Description                                     |
| ---------------- | ----------------------------------------------- |
| `dev`            | Start Next.js development server                |
| `build`          | Build the application for production            |
| `start`          | Start the production server                     |
| `lint`           | Run oxlint                                      |
| `lint:fix`       | Run oxlint with auto-fix                        |
| `test`           | Run the unit tests once with Vitest             |
| `test:watch`     | Run the unit tests in watch mode                |
| `test:coverage`  | Run the unit tests with coverage                |
| `test:e2e`       | Run the Playwright end-to-end suite             |
| `test:e2e:ui`    | Run the end-to-end suite in the Playwright UI   |
| `e2e:browsers`   | Install the browsers the end-to-end suite needs |
| `typecheck`      | Run TypeScript type checking                    |
| `typegen:sanity` | Generate TypeScript types from Sanity schemas   |
| `typegen:routes` | Generate Next.js route types                    |

## Project Structure

```text
apps/web/
├── src/
│   ├── actions/            # Server actions (Linear, contact form)
│   ├── app/                # Next.js App Router pages
│   │   ├── (legal)/        # Legal pages (privacy, imprint)
│   │   ├── angebot/        # Offer/group pages
│   │   ├── api/            # API routes
│   │   ├── kontakt/        # Contact pages
│   │   ├── mitgliedschaft/ # Membership pages
│   │   ├── news/           # News articles
│   │   └── verein/         # About us pages
│   ├── components/         # React components
│   │   ├── layout/         # Layout components (footer, etc.)
│   │   ├── section/        # Page sections
│   │   ├── ui/             # Shadcn UI components
│   │   └── with-logic/     # Components with business logic
│   ├── constants/          # App constants
│   ├── hooks/              # React hooks
│   ├── icons/              # Custom icons
│   ├── images/             # Static images
│   ├── lib/                # Utilities and helpers
│   │   ├── actions/        # Action utilities
│   │   ├── resend.ts       # Email service
│   │   ├── sanity/         # Sanity CMS integration
│   │   └── validations/    # Zod schemas
│   ├── types/              # TypeScript types
│   └── utils/              # Utility functions
└── public/                 # Static assets
```

## Key Technologies

### Core

- **Next.js 16** - React framework with App Router
- **React 19** - UI library
- **TypeScript** - Type safety

### Styling

- **Tailwind CSS 4** - Utility-first CSS framework
- **Base UI** - Unstyled component primitives
- **Shadcn UI** - Component patterns with CVA variants
- **CSS Modules** - Component-scoped styles

### Content Management

- **Sanity CMS** - Headless CMS
- **GROQ** - Query language for Sanity
- **next-sanity** - Sanity integration for Next.js

### Forms & Validation

- **React Hook Form** - Form state management
- **Zod** - Schema validation
- **@hookform/resolvers** - Zod integration

### Other

- **next-safe-action** - Type-safe server actions
- **Resend** - Email service
- **Vercel Analytics** - Analytics
- **@tsgi-web/shared** - Shared utilities and components
- **@tsgi-web/email** - Email templates

## Environment Variables

Create a `.env.local` file in `apps/web/` with the following variables:

```bash
# Sanity CMS
NEXT_PUBLIC_SANITY_API_VERSION=2025-02-19
NEXT_PUBLIC_SANITY_DATASET=production
NEXT_PUBLIC_SANITY_PROJECT_ID=your_project_id
NEXT_PUBLIC_SANITY_STUDIO_URL=http://localhost:3333
SANITY_API_READ_TOKEN=your_read_token
SANITY_REVALIDATE_SECRET=your_revalidate_secret

# Email
RESEND_API_KEY=your_resend_api_key

# Linear (for issue tracking)
LINEAR_API_KEY=your_linear_api_key
LINEAR_TEAM_ID=your_linear_team_id

# Vercel
VERCEL_OIDC_TOKEN=your_vercel_token
VERCEL_PROJECT_PRODUCTION_URL=your_VERCEL_PROJECT_PRODUCTION_URL
```

## Type Generation

After making changes to Sanity schemas, generate TypeScript types:

```bash
# From monorepo root (recommended)
turbo extract-types && turbo typegen:sanity

# Or manually
cd apps/studio && pnpm run extract-types
cd apps/web && pnpm run typegen:sanity
```

Generate Next.js route types:

```bash
cd apps/web
pnpm run typegen:routes
```

## Code Conventions

### Components

- Use **function declarations** (not arrow functions)
- Prefer **named exports** over default exports
- Place **TypeScript interfaces** at the end of files
- Minimize `'use client'` usage - prefer server components

**Example:**

```tsx
export function MyComponent({ title }: MyComponentProps) {
	return <div>{title}</div>;
}

interface MyComponentProps {
	title: string;
}
```

### File Naming

- Use **kebab-case** for file and directory names
- Use `.tsx` for React components, `.ts` for utilities
- Use `.module.css` for CSS modules

### Styling Guidelines

- Use **Tailwind CSS** utility classes
- Follow **Shadcn UI** component patterns on **Base UI** primitives
- Use **CSS Modules** for component-specific styles
- Mobile-first responsive design

## Building for Production

```bash
# Build the application
pnpm run build

# Start production server
pnpm run start
```

## Deployment

The application is deployed on **Vercel**. The deployment process is automated via:

- Git push to main branch triggers deployment
- Environment variables configured in Vercel dashboard
- Sanity webhooks configured for on-demand revalidation

See [SANITY_WEBHOOK_SETUP.md](../../docs/SANITY_WEBHOOK_SETUP.md) for webhook configuration.

## Development Workflow

1. **Make changes** to code or Sanity schemas
2. **Generate types** if schemas changed (`pnpm run typegen:sanity`)
3. **Run linting** (`pnpm run lint`)
4. **Type check** (`pnpm run typecheck`)
5. **Test locally** (`pnpm run dev`)
6. **Build** to verify (`pnpm run build`)

## Related Documentation

- [CLAUDE.md](../../CLAUDE.md) - Detailed project documentation
- [CONTRIBUTING.md](../../.github/CONTRIBUTING.md) - Contribution guidelines
- [packages/shared/README.md](../../packages/shared/README.md) - Shared package docs
- [packages/email/README.md](../../packages/email/README.md) - Email templates docs

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Sanity Documentation](https://www.sanity.io/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Base UI Documentation](https://base-ui.com)
- [Shadcn UI Documentation](https://ui.shadcn.com)

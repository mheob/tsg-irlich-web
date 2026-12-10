# UI components (Base UI, Shadcn style)

Read this when you add or change a component in `apps/web/src/components/ui/` or compose Base UI parts.

- **Micro folder structure** - components are broken into small, focused parts
- Components in `src/components/ui/` follow Shadcn patterns (CVA) and wrap `@base-ui/react` primitives
- Composition uses Base UI's `render` prop, never Radix's `asChild`: `<Button render={<Link href="/x" />}>` replaces `<Button asChild><Link href="/x">`. For a component of your own, implement it with `useRender` from `@base-ui/react/use-render` — it is server-safe, so the wrapper stays a server component
- Passing a **server** component through a Base UI part's `render` prop only works when its children go inside that element: `<DialogTrigger render={<Button>Label</Button>} />`, never `<DialogTrigger render={<Button />}>Label</DialogTrigger>`. The server renders `Button` before `DialogTrigger` clones anything into it on the client, so trigger children arrive too late and the button ships empty (`<span></span>` in the prerendered HTML). Inside a `'use client'` file either shape works, because nothing is rendered until after the clone
- Base UI's `Button`, `Dialog.Close` and `Select.Trigger` enforce button semantics on whatever they render as, so a link must never go through them. `ButtonLink` (`src/components/ui/button/button-link.tsx`) styles the anchor itself instead
- State lives in bare data attributes (`data-open`, `data-checked`, `data-pressed`, `data-highlighted`), not in Radix's `data-state="…"`. Enter and exit animations use `transition-*` with `data-starting-style:` and `data-ending-style:` — `tailwindcss-animate` is no longer installed
- `apps/web/components.json` names the `base-lyra` style, so `shadcn add` delivers Base UI components rather than Radix ones (`shadcn info` reports `base: base`). It still delivers _that style's_ classes, not this app's, so a fetched component is a starting point to replay onto the existing wrapper, never a drop-in overwrite

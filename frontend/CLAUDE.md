@AGENTS.md

# Vouch frontend

Load the `vouch-ui` skill before touching any UI. It holds the design tokens, role theming, logo usage, and the shared component list.

- Professor pages: `app/professor/...`. Student pages: `app/student/...`. Shared UI: `components/`.
- Before pushing, run `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build`.

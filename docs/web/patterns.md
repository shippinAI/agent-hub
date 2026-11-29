# Web patterns

The web UI follows one layout so any person or agent can find, add and change code without reading the rest of
the app. `npm run check` in `web/` enforces it (TypeScript strict, `scripts/check-structure.mjs`, unit tests), and
CI runs the same check. New code goes in `src/features/`; the older folders (`pages/`, `ui/`, `lib/`) move over one
feature at a time.

## Folder law

```
src/
  features/<feature>/          one product capability, kebab-case
    index.ts                   the public surface; nothing outside imports deeper
    README.md                  what it does, a table of its files, the endpoints it reads
    <topic>.schema.ts          arktype schemas for every response it reads, and the inferred types
    <topic>.api.ts             the only module that calls the hub; checks every response with a schema
    <topic>.rules.ts           pure logic: no fetching, no React
    <topic>.rules.test.ts      node --test checks for the rules
    <topic>.parse.ts / .hash.ts / .store.ts   other single-purpose modules, named by role
    <feature>.css              styles for this feature, on the app tokens
    components/<Name>.tsx      one component per file, PascalCase
    pages/<Name>Page.tsx       routed screens
    hooks/use<Name>.ts         React hooks
  ui/                          app-wide primitives (Button, Card, Badge)
  lib/                         app-wide plumbing (api client, router, live feed, time)
```

- At most 4 levels below `src/`, the file included.
- A feature's top-level files are `<topic>.<role>.ts`, with role one of schema, api, rules, parse, hash, store or
  test. The name says what the file is; there is no `utils` or `helpers` file.
- Another feature, or app code, imports a feature only through its `index.ts`.

## Data at the boundary

- The hub's responses are untrusted input to the UI. Each one is checked with an arktype schema in
  `<topic>.schema.ts`, and the type is inferred from the schema, never written twice.
- Only `<topic>.api.ts` imports `lib/api`. A shape the UI does not expect fails there with arktype's summary,
  not later inside a render.
- No `any`. Use `unknown` and a schema.

## Screens

- Lead with the answer a person came for (for example "Gate passes" / "Gate blocks close"), then the detail.
- Every list has an empty state that says what would fill it.
- Status uses the shared `Badge` tones: green done or passed, red failed or broken, amber needs a look, blue in
  progress, outline not started.
- Claims the hub makes about itself are checked where the browser can check them (the transcript hash, the audit
  chain), and the page says which were checked.

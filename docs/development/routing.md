# Routing

Routes are files in `src/routes/` ([TanStack Router file-based routing](https://tanstack.com/router/latest/docs/framework/react/routing/file-based-routing)).
The Vite plugin regenerates `src/routeTree.gen.ts` whenever `pnpm dev`, `pnpm build` or `pnpm test`
runs. That file is committed so `tsc` works on a fresh checkout. Don't edit it by hand.

| URL                                 | File                                           | Purpose                                     |
| ----------------------------------- | ---------------------------------------------- | ------------------------------------------- |
| `/`                                 | `routes/index.tsx`                             | Redirects to `/models`                      |
| `/models`                           | `routes/models/index.tsx`                      | Model list                                  |
| `/models/:modelId`                  | `routes/models/$modelId.tsx`                   | Layout for a model: loads config, mode tabs |
| `/models/:modelId/`                 | `routes/models/$modelId/index.tsx`             | Model config: inputs, outputs, screens      |
| `/models/:modelId/interactive`      | `routes/models/$modelId/interactive/index.tsx` | Interactive mode                            |
| `/models/:modelId/interactive/grid` | `routes/models/$modelId/interactive/grid.tsx`  | Interactive dashboard grid ([layouts](layouts.md)) |
| `/models/:modelId/streaming`        | `routes/models/$modelId/streaming/index.tsx`   | Streaming mode (lume-model-api live stream) |
| `/models/:modelId/streaming/grid`   | `routes/models/$modelId/streaming/grid.tsx`    | Streaming dashboard grid ([layouts](layouts.md)) |
| `/models/:modelId/canopy`           | `routes/models/$modelId/canopy.tsx`            | Streaming mode (Canopy Hare PVs)            |

To add a mode, create `src/routes/models/$modelId/<mode>.tsx` (or `<mode>/index.tsx` if it has
child pages, as interactive and streaming do for their grids) and add a `navItem` for it in
`$modelId.tsx`. Loaders get the `queryClient` from router context (see `src/router.ts`), so they
prefetch with `queryClient.ensureQueryData(lumeQueries.…)` and components read the same cache
through the usual hooks. Files or folders starting with `-` in `src/routes/` are not treated as routes.

In development, the TanStack Router devtools (bottom-left) show the matched routes, params and
loader state, next to the TanStack Query devtools (bottom-right). Neither is included in production builds.


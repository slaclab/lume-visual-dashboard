# Dashboard layouts

Each model has a dashboard grid for each mode, at `/models/:modelId/interactive/grid` and
`/models/:modelId/streaming/grid`. For every (model, mode) pair:

- a **default layout** opens first. It is bundled with the app and is read-only;
- users can **Save as…** any number of their own layouts, then **Save**, **Rename…** or **Delete** them;
- the layout picker switches between the default and the user's layouts. The last one opened
  reopens on the next visit;
- layouts can be **exported** to and **imported** from YAML files.

There's no login, so layouts are stored in the browser (`localStorage`). They belong to one browser
on one machine. Export a layout to back it up or to move it to another machine.

The page asks before throwing away unsaved changes: when switching layouts, importing, leaving the page
or closing the tab.

## Code

| File                                                        | What it does                                                                |
| ----------------------------------------------------------- | --------------------------------------------------------------------------- |
| `src/components/grid/persistence/document.ts`               | `LayoutDocument` type, `parseLayout` (validate and migrate), `compactLayout` |
| `src/components/grid/persistence/store.ts`                  | `LayoutStore` interface and its `localStorage` implementation              |
| `src/components/grid/persistence/defaults.ts`               | Loads the bundled default for a (model, mode)                               |
| `src/components/grid/persistence/files.ts`                  | YAML export and import                                                      |
| `src/components/grid/persistence/load.ts`                   | `loadDashboard`, called by the grid routes' loaders                         |
| `src/components/grid/persistence/useSavedLayouts.ts`        | Open, save, save as, rename, delete, discard and import                     |
| `src/components/grid/LayoutToolbar.tsx`                     | The layout picker, buttons, menu and confirmations                         |

`LayoutStore` is async even though `localStorage` isn't. Moving layouts to IndexedDB or a server later
only needs a new implementation of the interface.

## File format

Bundled defaults, export files and stored layouts share one format. Imports also accept JSON.

```yaml
schemaVersion: 1
name: Beam overview
modelId: cu_hxr_staged
mode: streaming # or interactive
rows: 2
cols: 3
widgets:
  - id: item-1
    type: text # a key of WIDGETS in src/components/grid/widgets/registry.ts
    row: 0 # 0-indexed top-left cell
    col: 0
    rowSpan: 1
    colSpan: 2
    config: # the widget type's settings; anything left out uses its defaultConfig
      heading: Beam status
```

Exports also include `id`, `createdAt` and `updatedAt`. An import is always saved with a new id. Its name
gets a number if it's already taken, e.g. `Beam overview (2)`. An import for a different model or mode is
rejected.

Every layout goes through `parseLayout`, whether it comes from storage, a bundled default or an import:

- a widget with an unknown `type`, a bad position, a place outside the grid, or an overlap with an earlier
  widget is dropped, and the user sees a warning listing what was skipped;
- a config value that is missing or has the wrong type falls back to the widget's `defaultConfig`. A widget
  type can also define `normalizeConfig` to keep values within what its view can show. For example, Number
  limits `decimals` to 0–6;
- if a stored layout loses widgets this way (for example, their type was removed), the user is warned
  that saving the layout will remove them;
- a layout that can't be used at all (wrong `schemaVersion`, unknown `mode`, bad `rows`/`cols`) is
  refused with an error.

When the format changes, bump `SCHEMA_VERSION` and add a step to `migrate()` in `document.ts`, so
layouts saved in users' browsers keep working.

## Adding a model's default layout

1. Arrange the grid in the app, then choose **Export YAML** from the layout menu (⋮).
2. Save the file as `src/default-layouts/<modelId>/<mode>.yaml`, e.g.
   `src/default-layouts/cu_hxr_staged/streaming.yaml`. The folder and file name decide which model and
   mode it's for. `id`, `createdAt` and `updatedAt` can be deleted.
3. Edit it by hand if needed, e.g. to rename it or adjust widget settings.

Defaults are bundled with `import.meta.glob`, so a new or changed default needs a rebuild. A (model, mode)
without a file starts with an empty grid. A default that can't be read also falls back to an empty grid,
with a warning.

## Storage

Keys are prefixed with `lume-visual-dashboard:v1:`, because the deployment shares its origin
(`ard-modeling-service.slac.stanford.edu`) with other apps, such as Canopy:

| Key                                     | Value                                            |
| --------------------------------------- | ------------------------------------------------ |
| `…layout:<id>`                          | One layout, as compact JSON                      |
| `…index:<modelId>:<mode>`               | The list of layouts for the picker: id, name, updatedAt |
| `…active:<modelId>:<mode>`              | The id of the layout to open next time           |

Bundled defaults take no space. Stored layouts keep only the config values that differ from each widget's
`defaultConfig`. A typical layout is a few KB, and browsers allow about 5 MB per origin, so a user can keep
hundreds of layouts. For example, 5 layouts for each mode of 30 models, at about 30 widgets each, uses
about half of the quota.

If storage is full, **Save** shows an error and leaves the grid as it is. Export or delete layouts, then try
again. Layouts are lost if the user clears the site's data, and Safari may delete them after 7 days
without a visit. Exports are the backup.

import { DEFAULT_COLS, DEFAULT_ROWS } from '../constants';
import { type GridItem, overlaps } from '../layout';
import { WIDGETS, type WidgetInstance, type WidgetType } from '../widgets/registry';
import type { WidgetDefinition } from '../widgets/types';

export type DashboardMode = 'interactive' | 'streaming';

export const DASHBOARD_MODES: DashboardMode[] = ['interactive', 'streaming'];

export const SCHEMA_VERSION = 1 as const;

/** Id of a model's built-in layout, which is read-only. */
export const DEFAULT_LAYOUT_ID = 'default';

/** A widget with its place on the grid, as saved: one entry per widget. */
export type PlacedWidget = GridItem & WidgetInstance;

/** What a dashboard shows: the grid size and its widgets. */
export type DashboardContent = { rows: number; cols: number; widgets: PlacedWidget[] };

export type LayoutMeta = {
  id: string;
  name: string;
  modelId: string;
  mode: DashboardMode;
  /** ISO timestamps; empty for bundled defaults. */
  createdAt: string;
  updatedAt: string;
};

/** A saved layout. Stored, bundled defaults and export files all use this shape. */
export type LayoutDocument = { schemaVersion: typeof SCHEMA_VERSION } & LayoutMeta &
  DashboardContent;

export type LayoutSummary = Pick<LayoutDocument, 'id' | 'name' | 'updatedAt'>;

/** A usable layout, plus what had to be dropped from it (see `parseLayout`). */
export type ParsedLayout = { layout: LayoutDocument; warnings: string[] };

export class LayoutError extends Error {
  override name = 'LayoutError';
}

export const emptyContent = (): DashboardContent => ({
  rows: DEFAULT_ROWS,
  cols: DEFAULT_COLS,
  widgets: [],
});

export const isDefaultLayout = (layout: Pick<LayoutMeta, 'id'>) => layout.id === DEFAULT_LAYOUT_ID;

export const summarize = ({ id, name, updatedAt }: LayoutDocument): LayoutSummary => ({
  id,
  name,
  updatedAt,
});

/** Next free number for `item-N` ids, so new widgets never reuse a loaded id. */
export function nextItemNumber(ids: Iterable<string>): number {
  let max = 0;
  for (const id of ids) {
    const match = /^item-(\d+)$/.exec(id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

const canonical = ({ rows, cols, widgets }: DashboardContent) =>
  JSON.stringify({ rows, cols, widgets: [...widgets].sort((a, b) => a.id.localeCompare(b.id)) });

/** Whether two dashboards look the same, ignoring widget order. */
export const sameContent = (a: DashboardContent, b: DashboardContent) =>
  canonical(a) === canonical(b);

/** `name`, or `name (2)`, `name (3)`… if it's already taken (case-insensitively). */
export function uniqueName(name: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  let n = 2;
  while (used.has(`${name} (${n})`.toLowerCase())) n++;
  return `${name} (${n})`;
}

/** Keeps only config values that differ from the type's defaults; `parseLayout` fills them back in. */
export function compactLayout(layout: LayoutDocument): LayoutDocument {
  return {
    ...layout,
    widgets: layout.widgets.map((widget) => {
      const defaults = WIDGETS[widget.type].defaultConfig as Record<string, unknown>;
      const config = Object.fromEntries(
        Object.entries(widget.config).filter(
          ([key, value]) => JSON.stringify(value) !== JSON.stringify(defaults[key])
        )
      );
      return { ...widget, config } as PlacedWidget;
    }),
  };
}

type RawObject = Record<string, unknown>;

const isObject = (value: unknown): value is RawObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isInt = (value: unknown, min: number): value is number =>
  Number.isInteger(value) && (value as number) >= min;

// The largest grid a layout may ask for, so a bad file can't create millions of cells
const MAX_LINES = 100;

/** Upgrades older documents to the current schema; add a step here whenever the format changes. */
function migrate(raw: RawObject): RawObject {
  const version = raw.schemaVersion;
  if (!isInt(version, 1)) throw new LayoutError('The layout has no valid schemaVersion.');
  if (version > SCHEMA_VERSION) {
    throw new LayoutError(
      `The layout uses schema version ${version}, but this dashboard only reads up to ${SCHEMA_VERSION}.`
    );
  }
  return raw;
}

function readMeta(raw: RawObject, fallback: Partial<LayoutMeta>): LayoutMeta {
  const text = (key: keyof LayoutMeta) => {
    const value = raw[key] ?? fallback[key];
    if (typeof value !== 'string') throw new LayoutError(`The layout has no valid "${key}".`);
    return value;
  };
  const mode = text('mode');
  if (!DASHBOARD_MODES.includes(mode as DashboardMode)) {
    throw new LayoutError(`"${mode}" is not a dashboard mode (${DASHBOARD_MODES.join(', ')}).`);
  }
  const meta = {
    id: text('id'),
    name: text('name').trim(),
    modelId: text('modelId'),
    mode: mode as DashboardMode,
    createdAt: text('createdAt'),
    updatedAt: text('updatedAt'),
  };
  if (!meta.id || !meta.name || !meta.modelId) {
    throw new LayoutError('The layout needs a non-empty id, name and modelId.');
  }
  return meta;
}

/** Saved values over the type's defaults; values of the wrong type fall back to the default. */
function readConfig(type: WidgetType, raw: unknown): WidgetInstance['config'] {
  // Seen generically: the config is checked against its own defaults, key by key
  const definition = WIDGETS[type] as unknown as Pick<
    WidgetDefinition<Record<string, unknown>>,
    'defaultConfig' | 'normalizeConfig'
  >;
  const defaults = definition.defaultConfig;
  const saved = isObject(raw) ? raw : {};
  const config = Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => {
      const value = saved[key];
      const fits = Array.isArray(fallback)
        ? Array.isArray(value) && value.every((v) => typeof v === typeof (fallback[0] ?? v))
        : typeof value === typeof fallback && (typeof value !== 'number' || Number.isFinite(value));
      return [key, structuredClone(fits ? value : fallback)];
    })
  );
  return (definition.normalizeConfig?.(config) ?? config) as WidgetInstance['config'];
}

function readWidgets(raw: unknown, rows: number, cols: number, warnings: string[]) {
  if (raw !== undefined && !Array.isArray(raw)) throw new LayoutError('"widgets" must be a list.');
  const widgets: PlacedWidget[] = [];
  for (const [index, entry] of ((raw ?? []) as unknown[]).entries()) {
    const label = isObject(entry) && typeof entry.id === 'string' ? entry.id : `#${index + 1}`;
    const skip = (reason: string) => warnings.push(`Skipped widget ${label}: ${reason}.`);
    if (!isObject(entry)) {
      skip('not an object');
      continue;
    }
    const { id, type, row, col, rowSpan, colSpan, config } = entry;
    if (typeof id !== 'string' || !id) {
      skip('missing id');
    } else if (widgets.some((w) => w.id === id)) {
      skip('duplicate id');
    } else if (typeof type !== 'string' || !(type in WIDGETS)) {
      skip(`unknown type "${String(type)}"`);
    } else if (!isInt(row, 0) || !isInt(col, 0) || !isInt(rowSpan, 1) || !isInt(colSpan, 1)) {
      skip('invalid position');
    } else if (row + rowSpan > rows || col + colSpan > cols) {
      skip('outside the grid');
    } else {
      const widget = {
        id,
        row,
        col,
        rowSpan,
        colSpan,
        type,
        config: readConfig(type as WidgetType, config),
      } as PlacedWidget;
      if (widgets.some((w) => overlaps(w, widget))) skip('overlaps another widget');
      else widgets.push(widget);
    }
  }
  return widgets;
}

/**
 * Checks a layout from storage, a bundled default or an imported file. Missing metadata is taken
 * from `fallback`. Throws `LayoutError` if the layout can't be used at all; widgets that can't be
 * placed are dropped and described in `warnings`.
 */
export function parseLayout(raw: unknown, fallback: Partial<LayoutMeta> = {}): ParsedLayout {
  if (!isObject(raw)) throw new LayoutError('The layout is not an object.');
  const doc = migrate(raw);
  const meta = readMeta(doc, fallback);
  const { rows, cols } = doc;
  if (!isInt(rows, 1) || !isInt(cols, 1) || rows > MAX_LINES || cols > MAX_LINES) {
    throw new LayoutError(`"rows" and "cols" must be whole numbers from 1 to ${MAX_LINES}.`);
  }
  const warnings: string[] = [];
  const widgets = readWidgets(doc.widgets, rows, cols, warnings);
  return { layout: { schemaVersion: SCHEMA_VERSION, ...meta, rows, cols, widgets }, warnings };
}

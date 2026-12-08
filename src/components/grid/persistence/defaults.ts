import {
  type DashboardMode,
  DEFAULT_LAYOUT_ID,
  emptyContent,
  type LayoutMeta,
  type ParsedLayout,
  SCHEMA_VERSION,
} from './document';
import { parseLayoutText } from './files';

/** File path → loader for its text. */
export type LayoutFiles = Record<string, () => Promise<string>>;

/** Bundled defaults: `src/default-layouts/<modelId>/<mode>.yaml`, each loaded only when needed. */
const BUNDLED: LayoutFiles = import.meta.glob<string>('/src/default-layouts/*/*.yaml', {
  query: '?raw',
  import: 'default',
});

export function createDefaultLayoutLoader(files: LayoutFiles) {
  return async (modelId: string, mode: DashboardMode): Promise<ParsedLayout> => {
    const meta: LayoutMeta = {
      id: DEFAULT_LAYOUT_ID,
      name: 'Default',
      modelId,
      mode,
      createdAt: '',
      updatedAt: '',
    };
    const empty = { schemaVersion: SCHEMA_VERSION, ...meta, ...emptyContent() };
    const file = Object.entries(files).find(([path]) => path.endsWith(`/${modelId}/${mode}.yaml`));
    if (!file) return { layout: empty, warnings: [] };
    try {
      const { layout, warnings } = parseLayoutText(await file[1](), meta);
      // The file's location decides which model and mode it's for
      return { layout: { ...layout, id: DEFAULT_LAYOUT_ID, modelId, mode }, warnings };
    } catch (error) {
      return {
        layout: empty,
        warnings: [`The default layout couldn't be read: ${(error as Error).message}`],
      };
    }
  };
}

/** A model's bundled default layout for `mode`, or an empty grid if it has none. */
export const loadDefaultLayout = createDefaultLayoutLoader(BUNDLED);

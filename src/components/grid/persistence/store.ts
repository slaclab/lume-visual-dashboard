import {
  compactLayout,
  type DashboardMode,
  type LayoutDocument,
  LayoutError,
  type LayoutSummary,
  type ParsedLayout,
  parseLayout,
  summarize,
} from './document';

/**
 * Where a browser keeps its custom layouts. Async so it can later be backed by IndexedDB or a
 * server without changing its callers.
 */
export interface LayoutStore {
  /** Custom layouts for a model's mode, in the order they were created. */
  list(modelId: string, mode: DashboardMode): Promise<LayoutSummary[]>;
  /**
   * Undefined if there's no such layout; throws `LayoutError` if it's unreadable. Widgets that can
   * no longer be shown (e.g. their type was removed) are dropped and described in `warnings`.
   */
  get(id: string): Promise<ParsedLayout | undefined>;
  /** Adds or replaces a layout. Throws `StorageFullError` if the browser has no room left. */
  save(layout: LayoutDocument): Promise<void>;
  remove(modelId: string, mode: DashboardMode, id: string): Promise<void>;
  /** The layout last opened for a model's mode, if any. */
  getActiveId(modelId: string, mode: DashboardMode): Promise<string | undefined>;
  setActiveId(modelId: string, mode: DashboardMode, id: string | undefined): Promise<void>;
}

export class StorageFullError extends Error {
  override name = 'StorageFullError';
  constructor() {
    super(
      "The browser's storage for this site is full. Export or delete some layouts, then try again."
    );
  }
}

// The origin is shared with other apps (e.g. Canopy), so every key is namespaced
export const STORAGE_PREFIX = 'lume-visual-dashboard:v1:';

const isQuotaError = (error: unknown) =>
  error instanceof DOMException &&
  (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');

/** A `LayoutStore` in `localStorage` (or any `Storage`): one key per layout, plus a list per mode. */
export function createLocalLayoutStore(
  storage: () => Storage = () => window.localStorage,
  prefix = STORAGE_PREFIX
): LayoutStore {
  const scope = (modelId: string, mode: DashboardMode) => `${encodeURIComponent(modelId)}:${mode}`;
  const keys = {
    layout: (id: string) => `${prefix}layout:${id}`,
    index: (modelId: string, mode: DashboardMode) => `${prefix}index:${scope(modelId, mode)}`,
    active: (modelId: string, mode: DashboardMode) => `${prefix}active:${scope(modelId, mode)}`,
  };

  const write = (key: string, value: string) => {
    try {
      storage().setItem(key, value);
    } catch (error) {
      throw isQuotaError(error) ? new StorageFullError() : error;
    }
  };

  const readIndex = (modelId: string, mode: DashboardMode): LayoutSummary[] => {
    try {
      const index: unknown = JSON.parse(storage().getItem(keys.index(modelId, mode)) ?? '[]');
      return Array.isArray(index) ? index : [];
    } catch {
      return [];
    }
  };

  return {
    async list(modelId, mode) {
      return readIndex(modelId, mode);
    },

    async get(id) {
      const text = storage().getItem(keys.layout(id));
      if (text === null) return undefined;
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new LayoutError('The saved layout is not valid JSON.');
      }
      return parseLayout(raw);
    },

    async save(layout) {
      const { modelId, mode, id } = layout;
      const key = keys.layout(id);
      const previous = storage().getItem(key);
      write(key, JSON.stringify(compactLayout(layout)));

      const index = readIndex(modelId, mode);
      const at = index.findIndex((entry) => entry.id === id);
      if (at === -1) index.push(summarize(layout));
      else index[at] = summarize(layout);
      try {
        write(keys.index(modelId, mode), JSON.stringify(index));
      } catch (error) {
        // Keep the layout and the list in step
        if (previous === null) storage().removeItem(key);
        else storage().setItem(key, previous);
        throw error;
      }
    },

    async remove(modelId, mode, id) {
      const index = readIndex(modelId, mode).filter((entry) => entry.id !== id);
      storage().setItem(keys.index(modelId, mode), JSON.stringify(index));
      storage().removeItem(keys.layout(id));
      if (storage().getItem(keys.active(modelId, mode)) === id) {
        storage().removeItem(keys.active(modelId, mode));
      }
    },

    async getActiveId(modelId, mode) {
      return storage().getItem(keys.active(modelId, mode)) ?? undefined;
    },

    async setActiveId(modelId, mode, id) {
      if (id === undefined) storage().removeItem(keys.active(modelId, mode));
      else write(keys.active(modelId, mode), id);
    },
  };
}

export const layoutStore = createLocalLayoutStore();

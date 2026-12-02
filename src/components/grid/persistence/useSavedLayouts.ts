import { useState } from 'react';
import {
  type DashboardContent,
  type DashboardMode,
  isDefaultLayout,
  type LayoutDocument,
  LayoutError,
  SCHEMA_VERSION,
  uniqueName,
} from './document';
import { parseLayoutText } from './files';
import { type DashboardData, droppedWidgetWarnings } from './load';
import { layoutStore, type LayoutStore } from './store';

export type LayoutNotice = {
  kind: 'error' | 'warning' | 'success';
  title: string;
  subtitle?: string;
};

// crypto.randomUUID only exists in secure contexts (HTTPS or localhost)
const newLayoutId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const warningNotice = (title: string, warnings: string[]): LayoutNotice | null =>
  warnings.length ? { kind: 'warning', title, subtitle: warnings.join(' ') } : null;

/**
 * The layouts a user can switch between for one model's mode, and the open layout as last saved.
 * `loadKey` changes whenever a different layout (or the saved version of the same one) should be
 * shown, so the dashboard can remount with it.
 */
export function useSavedLayouts(
  modelId: string,
  mode: DashboardMode,
  data: DashboardData,
  store: LayoutStore = layoutStore
) {
  const { defaultLayout } = data;
  const [layouts, setLayouts] = useState(data.layouts);
  const [current, setCurrent] = useState(data.active);
  const [loadKey, setLoadKey] = useState(0);
  const [notice, setNotice] = useState(() =>
    warningNotice('Part of the layout could not be loaded', data.warnings)
  );

  const show = (layout: LayoutDocument) => {
    setCurrent(layout);
    setLoadKey((key) => key + 1);
  };

  const refreshList = async () => setLayouts(await store.list(modelId, mode));

  /** Runs a store action, turning any failure into an error notice. Resolves to whether it worked. */
  const attempt = async (title: string, action: () => Promise<void>) => {
    try {
      await action();
      return true;
    } catch (error) {
      setNotice({ kind: 'error', title, subtitle: (error as Error).message });
      return false;
    }
  };

  const takenNames = (exceptId?: string) => [
    defaultLayout.name,
    ...layouts.filter((l) => l.id !== exceptId).map((l) => l.name),
  ];

  const now = () => new Date().toISOString();

  return {
    defaultLayout,
    layouts,
    /** The open layout as last saved; compare with the dashboard to find unsaved changes. */
    current,
    loadKey,
    notice,
    dismissNotice: () => setNotice(null),
    takenNames,

    open: (id: string) =>
      attempt("Couldn't open the layout", async () => {
        if (isDefaultLayout({ id })) {
          show(defaultLayout);
          await store.setActiveId(modelId, mode, undefined);
          return;
        }
        const saved = await store.get(id);
        if (!saved) {
          await refreshList();
          throw new LayoutError('It no longer exists.');
        }
        show(saved.layout);
        setNotice(
          warningNotice('Part of the layout could not be loaded', droppedWidgetWarnings(saved))
        );
        await store.setActiveId(modelId, mode, id);
      }),

    /** Overwrites the open custom layout with `content`. */
    save: (content: DashboardContent) =>
      attempt('Layout not saved', async () => {
        if (isDefaultLayout(current)) throw new LayoutError('The default layout is read-only.');
        const layout = { ...current, ...content, updatedAt: now() };
        await store.save(layout);
        setCurrent(layout);
        await refreshList();
      }),

    /** Saves `content` as a new custom layout and switches to it. */
    saveAs: (name: string, content: DashboardContent) =>
      attempt('Layout not saved', async () => {
        const time = now();
        const layout: LayoutDocument = {
          schemaVersion: SCHEMA_VERSION,
          id: newLayoutId(),
          name,
          modelId,
          mode,
          createdAt: time,
          updatedAt: time,
          ...content,
        };
        await store.save(layout);
        setCurrent(layout);
        await refreshList();
        await store.setActiveId(modelId, mode, layout.id);
      }),

    /** Renames the open custom layout; any unsaved changes stay unsaved. */
    rename: (name: string) =>
      attempt('Layout not renamed', async () => {
        const layout = { ...current, name, updatedAt: now() };
        await store.save(layout);
        setCurrent(layout);
        await refreshList();
      }),

    /** Deletes the open custom layout and shows the default. */
    remove: () =>
      attempt('Layout not deleted', async () => {
        await store.remove(modelId, mode, current.id);
        show(defaultLayout);
        await refreshList();
      }),

    /** Throws away unsaved changes. */
    discard: () => setLoadKey((key) => key + 1),

    /** Adds a layout from an exported file as a new custom layout and switches to it. */
    importText: (text: string, fileName: string) =>
      attempt(`Couldn't import ${fileName}`, async () => {
        const { layout, warnings } = parseLayoutText(text, {
          id: 'imported',
          name: fileName.replace(/\.(ya?ml|json)$/i, ''),
          modelId,
          mode,
          createdAt: '',
          updatedAt: '',
        });
        if (layout.modelId !== modelId || layout.mode !== mode) {
          throw new LayoutError(
            `It's a layout for ${layout.modelId} (${layout.mode}), not ${modelId} (${mode}).`
          );
        }
        const time = now();
        const imported = {
          ...layout,
          id: newLayoutId(),
          name: uniqueName(layout.name, takenNames()),
          createdAt: time,
          updatedAt: time,
        };
        await store.save(imported);
        show(imported);
        await refreshList();
        await store.setActiveId(modelId, mode, imported.id);
        setNotice(
          warningNotice(`Imported "${imported.name}" with problems`, warnings) ?? {
            kind: 'success',
            title: `Imported "${imported.name}"`,
          }
        );
      }),
  };
}

export type SavedLayouts = ReturnType<typeof useSavedLayouts>;

import { afterEach, describe, expect, it } from 'vitest';
import { createDefaultLayoutLoader } from './defaults';
import { type LayoutDocument, LayoutError, SCHEMA_VERSION } from './document';
import { loadDashboard } from './load';
import { createLocalLayoutStore, STORAGE_PREFIX, StorageFullError } from './store';

const layout = (id: string, name = id): LayoutDocument => ({
  schemaVersion: SCHEMA_VERSION,
  id,
  name,
  modelId: 'demo',
  mode: 'streaming',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  rows: 1,
  cols: 1,
  widgets: [],
});

afterEach(() => localStorage.clear());

describe('createLocalLayoutStore', () => {
  it('saves, lists, reads and removes layouts per model and mode', async () => {
    const store = createLocalLayoutStore();
    await store.save(layout('a', 'First'));
    await store.save(layout('b', 'Second'));
    await store.save({ ...layout('a'), name: 'Renamed' });
    await store.save({ ...layout('c'), mode: 'interactive' });
    await store.setActiveId('demo', 'streaming', 'a');

    expect((await store.list('demo', 'streaming')).map((l) => l.name)).toEqual([
      'Renamed',
      'Second',
    ]);
    expect(await store.get('b')).toEqual({ layout: layout('b', 'Second'), warnings: [] });
    expect(Object.keys(localStorage).every((key) => key.startsWith(STORAGE_PREFIX))).toBe(true);

    await store.remove('demo', 'streaming', 'a');
    expect((await store.list('demo', 'streaming')).map((l) => l.id)).toEqual(['b']);
    expect(await store.get('a')).toBeUndefined();
    // Removing the open layout forgets it, so the default opens next time
    expect(await store.getActiveId('demo', 'streaming')).toBeUndefined();
  });

  it('reports a full storage and leaves nothing half-saved', async () => {
    const data = new Map<string, string>();
    const full: Storage = {
      ...localStorage,
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        if (key.includes(':index:')) throw new DOMException('full', 'QuotaExceededError');
        data.set(key, value);
      },
      removeItem: (key) => void data.delete(key),
    };
    const store = createLocalLayoutStore(() => full);

    await expect(store.save(layout('a'))).rejects.toBeInstanceOf(StorageFullError);
    expect(data.size).toBe(0);
  });

  it('refuses to read a corrupt layout', async () => {
    localStorage.setItem(`${STORAGE_PREFIX}layout:a`, '{nope');
    await expect(createLocalLayoutStore().get('a')).rejects.toBeInstanceOf(LayoutError);
  });
});

describe('createDefaultLayoutLoader', () => {
  const load = createDefaultLayoutLoader({
    '/src/default-layouts/demo/streaming.yaml': async () =>
      'schemaVersion: 1\nname: Overview\nrows: 3\ncols: 4\n',
    '/src/default-layouts/demo/interactive.yaml': async () => 'schemaVersion: [',
  });

  it("reads a model's bundled default for the mode", async () => {
    const { layout: found, warnings } = await load('demo', 'streaming');
    expect(warnings).toEqual([]);
    expect(found).toMatchObject({ id: 'default', name: 'Overview', modelId: 'demo', rows: 3 });
  });

  it('falls back to an empty grid when there is no default, or it is unreadable', async () => {
    expect((await load('other', 'streaming')).layout).toMatchObject({ id: 'default', widgets: [] });
    const broken = await load('demo', 'interactive');
    expect(broken.layout.widgets).toEqual([]);
    expect(broken.warnings[0]).toMatch(/not valid YAML/);
  });
});

describe('loadDashboard', () => {
  const loadDefault = async () => ({ layout: layout('default', 'Default'), warnings: [] });

  it('opens the layout last chosen for the mode', async () => {
    const store = createLocalLayoutStore();
    await store.save(layout('a'));
    await store.setActiveId('demo', 'streaming', 'a');

    const data = await loadDashboard('demo', 'streaming', store, loadDefault);
    expect(data.active.id).toBe('a');
    expect(data.layouts.map((l) => l.id)).toEqual(['a']);
  });

  it('warns that saving will remove widgets the stored layout can no longer show', async () => {
    const store = createLocalLayoutStore();
    await store.setActiveId('demo', 'streaming', 'a');
    localStorage.setItem(
      `${STORAGE_PREFIX}layout:a`,
      JSON.stringify({
        ...layout('a', 'Beam'),
        widgets: [{ id: 'item-1', type: 'gauge', row: 0, col: 0, rowSpan: 1, colSpan: 1 }],
      })
    );

    const data = await loadDashboard('demo', 'streaming', store, loadDefault);
    expect(data.active.id).toBe('a');
    expect(data.warnings).toEqual([
      'Skipped widget item-1: unknown type "gauge".',
      'Saving "Beam" will remove these widgets from it.',
    ]);
  });

  it('shows the default, with a warning, if the last chosen layout is unreadable', async () => {
    const store = createLocalLayoutStore();
    await store.save(layout('a', 'Beam'));
    await store.setActiveId('demo', 'streaming', 'a');
    localStorage.setItem(`${STORAGE_PREFIX}layout:a`, '{nope');

    const data = await loadDashboard('demo', 'streaming', store, loadDefault);
    expect(data.active.id).toBe('default');
    expect(data.warnings).toEqual([
      `Couldn't open "Beam", so the default layout is shown: The saved layout is not valid JSON.`,
    ]);
  });
});

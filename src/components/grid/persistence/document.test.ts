import { describe, expect, it } from 'vitest';
import {
  compactLayout,
  type LayoutDocument,
  LayoutError,
  nextItemNumber,
  parseLayout,
  uniqueName,
} from './document';

const meta = {
  schemaVersion: 1,
  id: 'abc',
  name: 'Beam',
  modelId: 'demo',
  mode: 'streaming',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const at = (row: number, col: number) => ({ row, col, rowSpan: 1, colSpan: 1 });

describe('parseLayout', () => {
  it('fills missing or mistyped config values from the widget defaults', () => {
    const { layout, warnings } = parseLayout({
      ...meta,
      rows: 1,
      cols: 2,
      widgets: [
        { id: 'item-1', type: 'number', ...at(0, 0), config: { value: 'seven', label: 'Charge' } },
        { id: 'item-2', type: 'list', ...at(0, 1), config: { items: ['a', 2] } },
      ],
    });
    expect(warnings).toEqual([]);
    expect(layout.widgets.map((w) => w.config)).toEqual([
      { value: 42, label: 'Charge', unit: '', decimals: 0 },
      { title: 'List', items: ['First item', 'Second item'] },
    ]);
  });

  it("keeps values in the range the widget's view can show", () => {
    const { layout } = parseLayout({
      ...meta,
      rows: 1,
      cols: 1,
      widgets: [{ id: 'item-1', type: 'number', ...at(0, 0), config: { decimals: 200 } }],
    });
    // toFixed would throw for 200
    expect(layout.widgets[0].config).toMatchObject({ decimals: 6 });
  });

  it('drops widgets that are unknown, off the grid or overlapping, and says why', () => {
    const { layout, warnings } = parseLayout({
      ...meta,
      rows: 2,
      cols: 2,
      widgets: [
        { id: 'item-1', type: 'text', row: 0, col: 0, rowSpan: 2, colSpan: 1 },
        { id: 'item-2', type: 'gauge', ...at(0, 1) },
        { id: 'item-3', type: 'text', ...at(1, 2) },
        { id: 'item-4', type: 'text', ...at(1, 0) },
        { id: 'item-1', type: 'text', ...at(0, 1) },
      ],
    });
    expect(layout.widgets.map((w) => w.id)).toEqual(['item-1']);
    expect(warnings).toEqual([
      'Skipped widget item-2: unknown type "gauge".',
      'Skipped widget item-3: outside the grid.',
      'Skipped widget item-4: overlaps another widget.',
      'Skipped widget item-1: duplicate id.',
    ]);
  });

  it('takes missing metadata from the fallback', () => {
    const { schemaVersion, rows, cols } = { ...meta, rows: 1, cols: 1 };
    const { layout } = parseLayout(
      { schemaVersion, rows, cols },
      {
        id: 'default',
        name: 'Default',
        modelId: 'demo',
        mode: 'interactive',
        createdAt: '',
        updatedAt: '',
      }
    );
    expect(layout).toMatchObject({ id: 'default', mode: 'interactive', widgets: [] });
  });

  it.each([
    [{ ...meta, schemaVersion: 2, rows: 1, cols: 1 }, /schema version 2/],
    [{ ...meta, mode: 'replay', rows: 1, cols: 1 }, /not a dashboard mode/],
    [{ ...meta, rows: 0, cols: 1 }, /"rows" and "cols"/],
    [{ ...meta, rows: 1, cols: 1, widgets: {} }, /must be a list/],
    ['rows: 1', /not an object/],
  ])('rejects layouts it cannot use (%#)', (raw, message) => {
    expect(() => parseLayout(raw)).toThrow(LayoutError);
    expect(() => parseLayout(raw)).toThrow(message);
  });
});

describe('compactLayout', () => {
  it('stores only changed config values, which parseLayout restores', () => {
    const { layout } = parseLayout({
      ...meta,
      rows: 1,
      cols: 1,
      widgets: [{ id: 'item-1', type: 'text', ...at(0, 0), config: { heading: 'Beam' } }],
    });
    const compact = compactLayout(layout);
    expect(compact.widgets[0].config).toEqual({ heading: 'Beam' });
    expect(parseLayout(JSON.parse(JSON.stringify(compact))).layout).toEqual(
      layout satisfies LayoutDocument
    );
  });
});

describe('uniqueName', () => {
  it('numbers a name that is already taken, ignoring case', () => {
    expect(uniqueName('Beam', ['Other'])).toBe('Beam');
    expect(uniqueName('Beam', ['beam', 'Beam (2)'])).toBe('Beam (3)');
  });
});

describe('nextItemNumber', () => {
  it('continues after the highest item-N id', () => {
    expect(nextItemNumber(['item-2', 'item-10', 'custom'])).toBe(11);
    expect(nextItemNumber([])).toBe(1);
  });
});

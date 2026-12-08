import { useState } from 'react';
import type { DashboardContent, PlacedWidget } from '../persistence/document';
import { useGridLayout } from '../useGridLayout';
import { createWidget, type WidgetInstance } from '../widgets/registry';
import { DashboardContext, type DashboardState } from './dashboardContext';

type DashboardProviderProps = {
  /** What to show at first, e.g. a saved layout; an empty grid if omitted. Read on mount only. */
  initial?: DashboardContent;
  children: React.ReactNode;
};

/** Shares editing mode, the grid layout, the widgets and the selected widget with its children. */
function DashboardProvider({ initial, children }: DashboardProviderProps) {
  const [isEditing, setEditing] = useState(false);
  const [initialGrid] = useState(
    () =>
      initial && {
        rows: initial.rows,
        cols: initial.cols,
        items: Object.fromEntries(
          initial.widgets.map(({ id, row, col, rowSpan, colSpan }) => [
            id,
            { id, row, col, rowSpan, colSpan },
          ])
        ),
      }
  );
  const { addItemAt, ...gridLayout } = useGridLayout(initialGrid);
  const [widgets, setWidgets] = useState<Record<string, WidgetInstance>>(() =>
    Object.fromEntries(
      (initial?.widgets ?? []).map(({ id, type, config }) => [
        id,
        { type, config: structuredClone(config) } as WidgetInstance,
      ])
    )
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const setIsEditing = (next: boolean) => {
    setEditing(next);
    if (next) setSelectedId(null);
  };

  const updateWidget = (itemId: string, update: (widget: WidgetInstance) => WidgetInstance) =>
    setWidgets((prev) => (prev[itemId] ? { ...prev, [itemId]: update(prev[itemId]) } : prev));

  const value: DashboardState = {
    isEditing,
    setIsEditing,
    layout: {
      ...gridLayout,
      // Keep widgets in step with the grid items that exist
      removeItem: (itemId) => {
        gridLayout.removeItem(itemId);
        setWidgets((prev) =>
          Object.fromEntries(Object.entries(prev).filter(([id]) => id !== itemId))
        );
      },
    },
    widgets,
    content: {
      rows: gridLayout.rows,
      cols: gridLayout.cols,
      widgets: Object.values(gridLayout.items).flatMap((item) =>
        widgets[item.id] ? [{ ...item, ...widgets[item.id] } as PlacedWidget] : []
      ),
    },
    addWidget: (cell, type) => {
      const itemId = addItemAt(cell);
      if (itemId) {
        setWidgets((prev) => ({ ...prev, [itemId]: createWidget(type) }));
      }
      return itemId;
    },
    updateConfig: (itemId, patch) =>
      updateWidget(
        itemId,
        (widget) => ({ ...widget, config: { ...widget.config, ...patch } }) as WidgetInstance
      ),
    // Derived, so a removed widget or turning editing on clears it without extra bookkeeping
    selected: (!isEditing && selectedId && gridLayout.items[selectedId]) || null,
    select: setSelectedId,
  };

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export default DashboardProvider;

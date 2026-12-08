import { loadDefaultLayout } from './defaults';
import {
  type DashboardMode,
  isDefaultLayout,
  type LayoutDocument,
  type LayoutSummary,
  type ParsedLayout,
} from './document';
import { layoutStore, type LayoutStore } from './store';

export type DashboardData = {
  defaultLayout: LayoutDocument;
  /** The user's own layouts for this model and mode. */
  layouts: LayoutSummary[];
  /** The layout to show first: the one last opened, or the default. */
  active: LayoutDocument;
  /** Problems worth telling the user about, e.g. widgets that were dropped. */
  warnings: string[];
};

/** Explains widgets dropped from a saved layout, which saving it again would remove for good. */
export const droppedWidgetWarnings = ({ layout, warnings }: ParsedLayout) =>
  warnings.length
    ? [...warnings, `Saving "${layout.name}" will remove these widgets from it.`]
    : [];

/** Everything a model's grid page needs before it renders. Never throws: it falls back to the default. */
export async function loadDashboard(
  modelId: string,
  mode: DashboardMode,
  store: LayoutStore = layoutStore,
  loadDefault: (modelId: string, mode: DashboardMode) => Promise<ParsedLayout> = loadDefaultLayout
): Promise<DashboardData> {
  const { layout: defaultLayout, warnings } = await loadDefault(modelId, mode);
  let layouts: LayoutSummary[] = [];
  let active = defaultLayout;
  try {
    layouts = await store.list(modelId, mode);
    const activeId = await store.getActiveId(modelId, mode);
    if (activeId && !isDefaultLayout({ id: activeId })) {
      try {
        const saved = await store.get(activeId);
        if (saved) {
          active = saved.layout;
          warnings.push(...droppedWidgetWarnings(saved));
        }
      } catch (error) {
        const name = layouts.find((l) => l.id === activeId)?.name ?? activeId;
        warnings.push(
          `Couldn't open "${name}", so the default layout is shown: ${(error as Error).message}`
        );
      }
    }
  } catch (error) {
    warnings.push(`Saved layouts couldn't be read: ${(error as Error).message}`);
  }
  return { defaultLayout, layouts, active, warnings };
}

import DragDropContainer from '@components/DragDropContainer';
import DashboardProvider from '@components/grid/dashboard/DashboardProvider';
import { useDashboard } from '@components/grid/dashboard/dashboardContext';
import LayoutToolbar from '@components/grid/LayoutToolbar';
import type { DashboardMode } from '@components/grid/persistence/document';
import type { DashboardData } from '@components/grid/persistence/load';
import { type SavedLayouts, useSavedLayouts } from '@components/grid/persistence/useSavedLayouts';
import WidgetSettingsPanel from '@components/grid/WidgetSettingsPanel';

const ASIDE_WIDTH = 260;
// SWAPPS AppHeader height, which `.app-main` pads for (see App.css)
const HEADER_HEIGHT = '3rem';

/** Slides open while a widget is selected outside edit mode, and collapses otherwise. */
function ConfigurationAside() {
  const { selected } = useDashboard();
  const open = selected !== null;

  return (
    <aside
      aria-label="Configuration"
      inert={!open}
      style={{
        flex: 'none',
        width: open ? ASIDE_WIDTH : 0,
        marginRight: open ? '1rem' : 0,
        overflow: 'hidden',
        border: `${open ? 1 : 0}px solid #ccc`,
        transition: 'width 150ms, margin-right 150ms, border-width 150ms',
      }}
    >
      {/* Fixed width so the content is clipped, not squeezed, while the panel slides; long
          settings (e.g. a list widget's items) scroll within the panel */}
      <div
        style={{
          width: ASIDE_WIDTH,
          height: '100%',
          padding: '1rem',
          boxSizing: 'border-box',
          overflowY: 'auto',
        }}
      >
        <h2>Configuration</h2>
        <WidgetSettingsPanel />
      </div>
    </aside>
  );
}

const MODE_LABELS: Record<DashboardMode, string> = {
  interactive: 'Interactive',
  streaming: 'Streaming',
};

function GridMain({ mode, saved }: { mode: DashboardMode; saved: SavedLayouts }) {
  return (
    <div
      style={{
        border: '1px solid #ccc',
        padding: '1rem',
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <h2>{MODE_LABELS[mode]} grid</h2>
      <LayoutToolbar saved={saved} />

      {/* The grid takes whatever height is left */}
      <div style={{ flex: 1, minHeight: 0 }}>
        <DragDropContainer />
      </div>
    </div>
  );
}

type ModelGridPageProps = {
  modelId: string;
  mode: DashboardMode;
  /** From the route loader: the default, the user's saved layouts and the one to open. */
  data: DashboardData;
};

/** A model's dashboard grid for one mode, with layouts the user can save and switch between. */
function ModelGridPage({ modelId, mode, data }: ModelGridPageProps) {
  const saved = useSavedLayouts(modelId, mode, data);
  return (
    // Remounts whenever another layout (or the saved version of this one) is opened
    <DashboardProvider key={saved.loadKey} initial={saved.current}>
      {/* Exactly fills the window below the header, so this page never scrolls */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          height: `calc(100dvh - ${HEADER_HEIGHT})`,
          overflow: 'hidden',
        }}
      >
        <ConfigurationAside />
        <GridMain mode={mode} saved={saved} />
      </div>
    </DashboardProvider>
  );
}
export default ModelGridPage;

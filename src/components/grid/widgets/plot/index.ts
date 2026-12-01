import { ChartLine } from '@carbon/icons-react';
import type { ChartId, PhaseSpaceCoord } from '@components/plots/charts';
import type { WidgetDefinition } from '../types';
import PlotSettings from './Settings';
import PlotView from './View';

export type PlotKind = 'all' | 'scalar' | 'scalar-list' | 'array' | 'particles' | 'value';

export type PlotConfig = {
  /** The model to plot; empty until one is picked. */
  model: string;
  kind: PlotKind;
  variableId: string;
  chart?: ChartId;
  phaseX: PhaseSpaceCoord;
  phaseY: PhaseSpaceCoord;
  stat?: string;
  xScalar?: string;
  axis?: string;
};

export const plotWidget: WidgetDefinition<PlotConfig> = {
  name: 'Plot',
  description: 'Live chart of a model variable',
  icon: ChartLine,
  defaultConfig: { model: '', kind: 'all', variableId: '', phaseX: 'x', phaseY: 'px' },
  View: PlotView,
  Settings: PlotSettings,
};

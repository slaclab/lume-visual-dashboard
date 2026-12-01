import { fill, type WidgetViewProps } from '../types';
import PlotEmpty from '@components/plots/PlotEmpty';
import VariablePlot from '@components/plots/VariablePlot';
import { useLiveStream } from '@hooks/useLiveStream';
import { useSeriesHistory } from '@hooks/useSeriesHistory';
import { useThrottledValue } from '@hooks/useThrottledValue';
import { modelStreamTiming } from '@hooks/useModelStream';
import type { PlotConfig } from '.';
import { usePlotSelection } from './usePlotSelection';

function PlotView({ config }: WidgetViewProps<PlotConfig>) {
  const sel = usePlotSelection(config);
  const { variable, chart, axisId, xScalarId, listMode } = sel;

  const outputIds = listMode
    ? sel.outputs.filter((o) => o.kind === 'scalar').map((o) => o.id)
    : variable && chart
      ? [variable.id, ...(axisId ? [axisId] : []), ...(xScalarId ? [xScalarId] : [])]
      : [];
  const live = useLiveStream(config.model || undefined, { outputs: outputIds });
  const frame = useThrottledValue(live.frame, modelStreamTiming.displayIntervalMs);

  const sampled = variable ? frame?.outputs[variable.id] : undefined;
  const statNames = sampled?.kind === 'particles' ? Object.keys(sampled.stats) : [];
  const stat = config.stat && statNames.includes(config.stat) ? config.stat : statNames[0];
  const sampleValue =
    sampled?.kind === 'scalar'
      ? sampled.value
      : sampled?.kind === 'particles' && chart?.id === 'particle-stats-time-series' && stat
        ? (sampled.stats[stat] ?? null)
        : undefined;
  const pairKey = `${variable?.id ?? ''}:${stat ?? ''}|${xScalarId ?? ''}`;
  const history = useSeriesHistory(frame, sampleValue, pairKey);
  const xSampled = xScalarId ? frame?.outputs[xScalarId] : undefined;
  const xHistory = useSeriesHistory(
    frame,
    xSampled?.kind === 'scalar' ? xSampled.value : undefined,
    pairKey
  );

  let body: React.ReactNode;
  if (!config.model) body = <PlotEmpty>Choose a model and variable in the settings.</PlotEmpty>;
  else if (sel.isPending) body = <PlotEmpty>Loading model…</PlotEmpty>;
  else if (sel.error) body = <PlotEmpty>Failed to load {config.model}.</PlotEmpty>;
  else if (!listMode && !variable) body = <PlotEmpty>Choose a variable in the settings.</PlotEmpty>;
  else if (live.status === 'closed') body = <PlotEmpty>Live stream closed.</PlotEmpty>;
  else if (!chart) body = <PlotEmpty>No chart for this variable.</PlotEmpty>;
  else
    body = (
      <VariablePlot
        chart={chart.id}
        variableId={variable?.id ?? ''}
        axisId={axisId}
        phaseSpace={{ x: config.phaseX, y: config.phaseY }}
        stat={stat}
        xScalarId={xScalarId}
        xHistory={xHistory}
        history={history}
        outputs={frame?.outputs}
      />
    );

  return (
    <div style={{ ...fill, display: 'flex', flexDirection: 'column', padding: '0.5rem' }}>
      {variable || listMode ? (
        <strong style={{ fontSize: '0.875rem' }}>{listMode ? 'All scalars' : variable?.id}</strong>
      ) : null}
      <div style={{ flex: 1, minHeight: 0 }}>{body}</div>
    </div>
  );
}

export default PlotView;

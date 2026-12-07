import { Select, SelectItem } from '@carbon/react';
import { PHASE_SPACE_COORDS, type ChartId, type PhaseSpaceCoord } from '@components/plots/charts';
import VariableSearch from '@components/plots/VariableSearch';
import { useLiveStream } from '@hooks/useLiveStream';
import { useModels } from '@hooks/useLumeApi';
import { settingsStack, type WidgetSettingsProps } from '../types';
import type { PlotConfig, PlotKind } from '.';
import { usePlotSelection } from './usePlotSelection';

const KIND_LABELS: Record<PlotKind, string> = {
  all: 'All variables',
  scalar: 'Scalar',
  'scalar-list': 'All scalars (list)',
  array: 'NDVariable (array)',
  particles: 'Particle group',
  value: 'Other values',
};

/** The variable menu: pick a model, a variable and how to chart it. */
function PlotSettings({ widgetId, config, onChange }: WidgetSettingsProps<PlotConfig>) {
  const { data: models } = useModels();
  const sel = usePlotSelection(config);

  return (
    <div style={settingsStack}>
      <Select
        id={`${widgetId}-model`}
        labelText="Model"
        value={config.model}
        onChange={(e) => onChange({ model: e.target.value, variableId: '', chart: undefined })}
      >
        <SelectItem value="" text="Select a model" />
        {(models ?? []).map((m) => (
          <SelectItem key={m.name} value={m.name} text={m.name} />
        ))}
      </Select>
      {config.model ? (
        <Select
          id={`${widgetId}-kind`}
          labelText="Variable type"
          value={config.kind}
          onChange={(e) => onChange({ kind: e.target.value as PlotKind, variableId: '' })}
        >
          {(Object.keys(KIND_LABELS) as PlotKind[]).map((k) => (
            <SelectItem key={k} value={k} text={KIND_LABELS[k]} />
          ))}
        </Select>
      ) : null}
      {config.model && !sel.listMode ? (
        <>
          <VariableSearch
            id={`${widgetId}-variable`}
            titleText="Variable"
            items={sel.variables}
            selected={sel.variable}
            onSelect={(id) => onChange({ variableId: id, chart: undefined })}
          />
          <Select
            id={`${widgetId}-chart`}
            labelText="Chart type"
            value={sel.chart?.id ?? ''}
            disabled={sel.charts.length === 0}
            onChange={(e) => onChange({ chart: e.target.value as ChartId })}
          >
            {sel.charts.length === 0 ? (
              <SelectItem value="" text={sel.variable ? 'No chart for this variable' : '—'} />
            ) : (
              sel.charts.map((c) => <SelectItem key={c.id} value={c.id} text={c.label} />)
            )}
          </Select>
        </>
      ) : null}
      {sel.axisId ? (
        <Select
          id={`${widgetId}-axis`}
          labelText="x axis array"
          value={sel.axisId}
          onChange={(e) => onChange({ axis: e.target.value })}
        >
          {sel.axes.map((id) => (
            <SelectItem key={id} value={id} text={id} />
          ))}
        </Select>
      ) : null}
      {sel.chart?.id === 'phase-space-2d' ? (
        <>
          {(['phaseX', 'phaseY'] as const).map((key) => (
            <Select
              key={key}
              id={`${widgetId}-${key}`}
              labelText={key === 'phaseX' ? 'Horizontal axis' : 'Vertical axis'}
              value={config[key]}
              onChange={(e) => onChange({ [key]: e.target.value as PhaseSpaceCoord })}
            >
              {PHASE_SPACE_COORDS.map((c) => (
                <SelectItem key={c} value={c} text={c} />
              ))}
            </Select>
          ))}
        </>
      ) : null}
      {sel.chart?.id === 'scalar-vs-scalar' ? (
        <VariableSearch
          id={`${widgetId}-x-scalar`}
          titleText="x axis scalar"
          items={sel.otherScalars}
          selected={sel.otherScalars.find((o) => o.id === sel.xScalarId)}
          onSelect={(id) => id && onChange({ xScalar: id })}
        />
      ) : null}
      {sel.chart?.id === 'particle-stats-time-series' ? (
        <StatSelect
          widgetId={widgetId}
          model={config.model}
          variableId={sel.variable?.id}
          value={config.stat}
          onChange={(stat) => onChange({ stat })}
        />
      ) : null}
    </div>
  );
}

// The beam summary names only arrive with the first values, so the list fills in once they do.
function StatSelect({
  widgetId,
  model,
  variableId,
  value,
  onChange,
}: {
  widgetId: string;
  model: string;
  variableId?: string;
  value?: string;
  onChange: (value: string) => void;
}) {
  const live = useLiveStream(model, { outputs: variableId ? [variableId] : [] });
  const sampled = variableId ? live.frame?.outputs[variableId] : undefined;
  const names = sampled?.kind === 'particles' ? Object.keys(sampled.stats) : [];
  const selected = value && names.includes(value) ? value : (names[0] ?? '');

  return (
    <Select
      id={`${widgetId}-stat`}
      labelText="Beam summary value"
      value={selected}
      disabled={names.length === 0}
      onChange={(e) => onChange(e.target.value)}
    >
      {names.length === 0 ? (
        <SelectItem value="" text="Waiting for values…" />
      ) : (
        names.map((n) => <SelectItem key={n} value={n} text={n} />)
      )}
    </Select>
  );
}

export default PlotSettings;

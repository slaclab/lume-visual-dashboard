import { useModelConfig } from '@hooks/useLumeApi';
import { axisCandidates, chartsForVariable, SCALAR_LIST_CHART } from '@components/plots/charts';
import type { PlotConfig } from '.';

/** Works out which variable and chart a plot config means, falling back when a choice is stale. */
export function usePlotSelection(config: PlotConfig) {
  const { data: modelConfig, isPending, error } = useModelConfig(config.model || undefined);
  const outputs = modelConfig?.outputs ?? [];

  const listMode = config.kind === 'scalar-list';
  const variables = listMode
    ? []
    : outputs.filter((o) => config.kind === 'all' || o.kind === config.kind);
  const variable = listMode ? undefined : outputs.find((o) => o.id === config.variableId);

  const charts = variable ? chartsForVariable(variable, outputs) : [];
  const chart = listMode
    ? SCALAR_LIST_CHART
    : (charts.find((c) => c.id === config.chart) ?? charts[0]);

  const axes = variable ? axisCandidates(variable, outputs) : [];
  const axisId =
    chart?.id === 'line-vs-s'
      ? config.axis && axes.includes(config.axis)
        ? config.axis
        : axes[0]
      : undefined;

  const otherScalars = outputs.filter((o) => o.kind === 'scalar' && o.id !== variable?.id);
  const xScalarId =
    chart?.id === 'scalar-vs-scalar'
      ? otherScalars.find((o) => o.id === config.xScalar)?.id
      : undefined;

  return {
    modelConfig,
    isPending: Boolean(config.model) && isPending,
    error,
    outputs,
    listMode,
    variables,
    variable,
    charts,
    chart,
    axes,
    axisId,
    otherScalars,
    xScalarId,
  };
}

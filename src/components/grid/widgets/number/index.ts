import { CharacterWholeNumber } from '@carbon/icons-react';
import type { WidgetDefinition } from '../types';
import NumberSettings from './Settings';
import NumberView from './View';

const MAX_DECIMALS = 6;

export type NumberConfig = { value: number; label: string; unit: string; decimals: number };

export const numberWidget: WidgetDefinition<NumberConfig> = {
  name: 'Number',
  description: 'A single value with a label and unit',
  icon: CharacterWholeNumber,
  defaultConfig: { value: 42, label: 'Value', unit: '', decimals: 0 },
  // toFixed throws outside 0–100; the settings form allows 0–6
  normalizeConfig: (config) => ({
    ...config,
    decimals: Math.min(MAX_DECIMALS, Math.max(0, Math.round(config.decimals))),
  }),
  View: NumberView,
  Settings: NumberSettings,
};

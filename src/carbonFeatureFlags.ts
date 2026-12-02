// Opts in early to Carbon v12 behaviour that Carbon reports as available when a component checks it.
// Enabling them on the global scope covers every Carbon component (including @swapps/ui) without a
// <FeatureFlags> provider. Imported by main.tsx and the Vitest setup so tests render like the app.
import { merge } from '@carbon/feature-flags';
// @carbon/react merges its own defaults on load (dynamic floating styles off); importing it first
// makes those run before the overrides below.
import '@carbon/react';

merge({
  'enable-v12-release': true,
});

import { fireEvent, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server, TEST_BASE_URL } from '@test/server';
import { createWrapper } from '@test/utils';
import { createWidget } from '../registry';
import { WidgetConfigForm, WidgetView } from '../WidgetRenderers';

const api = (path: string) => `${TEST_BASE_URL}/api/v1${path}`;

describe('plot widget', () => {
  it('asks for a model while unconfigured', async () => {
    server.use(http.get(api('/models'), () => HttpResponse.json([])));
    render(<WidgetView widget={createWidget('plot')} />, { wrapper: createWrapper() });
    expect(screen.getByRole('status').textContent).toMatch(/choose a model/i);
  });

  it('lists models in its settings and reports the pick', async () => {
    server.use(
      http.get(api('/models'), () =>
        HttpResponse.json([{ name: 'demo', version: '1', description: '' }])
      )
    );
    const changes: unknown[] = [];
    render(
      <WidgetConfigForm
        widgetId="w"
        widget={createWidget('plot')}
        onChange={(patch) => changes.push(patch)}
      />,
      { wrapper: createWrapper() }
    );
    await screen.findByRole('option', { name: 'demo' });
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'demo' } });
    expect(changes).toEqual([{ model: 'demo', variableId: '', chart: undefined }]);
  });
});

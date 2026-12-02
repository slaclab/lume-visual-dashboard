import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ConfigResponse } from '@api/lume-model/types';
import { STORAGE_PREFIX } from '@components/grid/persistence/store';
import { createAppRouter } from '@/router';
import { server, TEST_BASE_URL } from '@test/server';
import { createTestQueryClient } from '@test/utils';

const config: ConfigResponse = {
  model: 'demo',
  version: '1',
  description: 'Demo model',
  inputs: [],
  outputs: [],
  screens: [],
};

beforeEach(() => {
  server.use(
    http.get(`${TEST_BASE_URL}/api/v1/models/demo/config`, () => HttpResponse.json(config))
  );
});

afterEach(() => localStorage.clear());

/** Opens the demo model's grid through the app router, as a user would. */
async function renderGrid(mode = 'streaming') {
  const queryClient = createTestQueryClient();
  const router = createAppRouter(queryClient, {
    history: createMemoryHistory({ initialEntries: [`/models/demo/${mode}/grid`] }),
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  await screen.findByRole('heading', { name: /grid$/ });
  return { router, view };
}

const setEditing = (on: boolean) => {
  const toggle = screen.queryByRole('button', { name: on ? 'Edit' : 'Stop Editing' });
  if (toggle) fireEvent.click(toggle);
};

async function setupWithWidget(type = 'Text') {
  await renderGrid();
  setEditing(true);
  fireEvent.click(screen.getAllByRole('button', { name: '+ Add item' })[0]);
  fireEvent.click(screen.getByRole('button', { name: `Add ${type} widget` }));
}

// Both modals stay mounted, so pick the dialog by its heading
const dialog = (heading: string) =>
  screen.getByRole('heading', { name: heading }).closest('[role="dialog"]') as HTMLElement;

// Collapsed (inert) panels are hidden from the accessibility tree, so look it up directly
const configuration = () => document.querySelector('aside[aria-label="Configuration"]')!;

const widget = () => document.querySelector<HTMLElement>('[data-widget-id="item-1"]');

describe('ModelGridPage', () => {
  it('removes a widget after confirming', async () => {
    await setupWithWidget();
    expect(screen.getAllByRole('button', { name: '+ Add item' })).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Remove item-1' }));
    fireEvent.click(within(dialog('Remove Text widget?')).getByRole('button', { name: 'Remove' }));

    expect(widget()).toBeNull();
    expect(screen.getAllByRole('button', { name: '+ Add item' })).toHaveLength(4);
  });

  it('keeps the widget when the removal is cancelled', async () => {
    await setupWithWidget();

    fireEvent.click(screen.getByRole('button', { name: 'Remove item-1' }));
    fireEvent.click(within(dialog('Remove Text widget?')).getByRole('button', { name: 'Cancel' }));

    expect(widget()).toBeTruthy();
    expect(screen.getAllByRole('button', { name: '+ Add item' })).toHaveLength(3);
  });

  it('asks for a widget type and adds nothing when cancelled', async () => {
    await renderGrid();
    setEditing(true);
    fireEvent.click(screen.getAllByRole('button', { name: '+ Add item' })[0]);
    // The close button is named by a Carbon tooltip, which is hidden once positioned
    fireEvent.click(within(dialog('Add widget')).getByLabelText('Close'));

    expect(widget()).toBeNull();
    expect(screen.getAllByRole('button', { name: '+ Add item' })).toHaveLength(4);
  });

  it("edits a widget's own settings", async () => {
    await setupWithWidget('Text');
    setEditing(false);
    fireEvent.click(screen.getByRole('button', { name: 'Configure item-1' }));

    const panel = screen.getByRole('region', { name: 'item-1 settings' });
    expect(within(panel).getByRole('heading', { name: 'Text · item-1' })).toBeTruthy();
    fireEvent.change(within(panel).getByLabelText('Heading'), { target: { value: 'Beam status' } });

    expect(within(widget()!).getByRole('heading', { name: 'Beam status' })).toBeTruthy();
  });

  it('configures a clicked widget outside edit mode', async () => {
    await setupWithWidget();
    setEditing(false);
    expect(configuration().hasAttribute('inert')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Configure item-1' }));
    expect(configuration().hasAttribute('inert')).toBe(false);
    const panel = screen.getByRole('region', { name: 'item-1 settings' });
    expect(within(panel).getByRole('heading', { name: 'Text · item-1' })).toBeTruthy();
    // Only the Color widget has a colour; other types have no background setting
    expect(within(panel).queryByText('Background')).toBeNull();
  });

  it('fills a Color widget with its picked colour', async () => {
    await setupWithWidget('Color');
    setEditing(false);
    fireEvent.click(screen.getByRole('button', { name: 'Configure item-1' }));

    const panel = screen.getByRole('region', { name: 'item-1 settings' });
    fireEvent.change(within(panel).getByLabelText('Colour'), { target: { value: '#0f62fe' } });

    const swatch = widget()?.querySelector<HTMLElement>('[data-color-swatch]');
    expect(swatch?.style.background).toBe('rgb(15, 98, 254)');
  });

  it('clears the selection when editing is turned on', async () => {
    await setupWithWidget();
    setEditing(false);
    fireEvent.click(screen.getByRole('button', { name: 'Configure item-1' }));

    setEditing(true);

    expect(screen.queryByRole('region', { name: 'item-1 settings' })).toBeNull();
    expect(configuration().hasAttribute('inert')).toBe(true);
  });
});

const layoutDialog = (heading: string) => within(dialog(heading));

/** Saves what's on the grid as a new layout called `name`. */
function saveAs(name: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Save as…' }));
  const modal = layoutDialog('Save layout as');
  fireEvent.change(modal.getByLabelText('Name'), { target: { value: name } });
  fireEvent.click(modal.getByRole('button', { name: 'Save' }));
}

function chooseLayout(label: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Layout' }));
  // Carbon keeps the floating list `visibility: hidden` in jsdom, which hides options from role queries
  const list = document.querySelector<HTMLElement>('#layout-picker [role="listbox"]')!;
  fireEvent.click(within(list).getByText(label));
}

const layoutPicker = () => screen.getByRole('combobox', { name: 'Layout' });

const isDirty = () => screen.queryByText('Unsaved changes') !== null;

function importFile(name: string, text: string) {
  const input = screen.getByLabelText('Import layout file');
  fireEvent.change(input, { target: { files: [new File([text], name)] } });
}

const yamlLayout = (modelId: string) => `schemaVersion: 1
name: Beam
modelId: ${modelId}
mode: streaming
rows: 2
cols: 3
widgets:
  - { id: item-4, type: text, row: 0, col: 0, rowSpan: 1, colSpan: 3, config: { heading: Beam status } }
`;

describe('ModelGridPage saved layouts', () => {
  it('saves the grid as a layout and reopens it on the next visit', async () => {
    await setupWithWidget('Text');
    expect(isDirty()).toBe(true);
    // The default is read-only
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);

    saveAs('Beam');
    await waitFor(() => expect(isDirty()).toBe(false));
    expect(layoutPicker().textContent).toContain('Beam');

    cleanup();
    await renderGrid();
    expect(layoutPicker().textContent).toContain('Beam');
    expect(widget()).toBeTruthy();
    expect(isDirty()).toBe(false);
  });

  it('asks before discarding unsaved changes when switching layouts', async () => {
    await setupWithWidget('Text');
    saveAs('Beam');
    await waitFor(() => expect(isDirty()).toBe(false));
    fireEvent.click(screen.getAllByRole('button', { name: '+ Add item' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Add Text widget' }));
    expect(isDirty()).toBe(true);

    chooseLayout('Default (default)');
    fireEvent.click(
      layoutDialog('Discard unsaved changes?').getByRole('button', { name: 'Cancel' })
    );
    expect(document.querySelectorAll('[data-widget-id]')).toHaveLength(2);

    chooseLayout('Default (default)');
    fireEvent.click(
      layoutDialog('Discard unsaved changes?').getByRole('button', { name: 'Discard changes' })
    );
    await waitFor(() => expect(widget()).toBeNull());

    chooseLayout('Beam');
    // Only the saved widget comes back
    await waitFor(() => expect(document.querySelectorAll('[data-widget-id]')).toHaveLength(1));
  });

  it('saves changes to a custom layout', async () => {
    await setupWithWidget('Text');
    saveAs('Beam');
    await waitFor(() => expect(isDirty()).toBe(false));
    setEditing(false);
    fireEvent.click(screen.getByRole('button', { name: 'Configure item-1' }));
    const panel = screen.getByRole('region', { name: 'item-1 settings' });
    fireEvent.change(within(panel).getByLabelText('Heading'), { target: { value: 'Saved' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(isDirty()).toBe(false));

    cleanup();
    await renderGrid();
    expect(within(widget()!).getByRole('heading', { name: 'Saved' })).toBeTruthy();
  });

  it('deletes a custom layout after confirming and shows the default', async () => {
    await setupWithWidget('Text');
    saveAs('Beam');
    await waitFor(() => expect(isDirty()).toBe(false));

    // Named by a Carbon tooltip, which is hidden once positioned
    fireEvent.click(document.querySelector('button.cds--overflow-menu')!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    fireEvent.click(layoutDialog('Delete "Beam"?').getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(layoutPicker().textContent).toContain('Default'));
    expect(widget()).toBeNull();
    expect(
      Object.keys(localStorage).filter((k) => k.startsWith(`${STORAGE_PREFIX}layout:`))
    ).toEqual([]);
  });

  it('imports a YAML layout as a new layout and opens it', async () => {
    await renderGrid();
    importFile('beam.yaml', yamlLayout('demo'));

    await screen.findByText('Imported "Beam"');
    expect(layoutPicker().textContent).toContain('Beam');
    const imported = document.querySelector<HTMLElement>('[data-widget-id="item-4"]');
    expect(within(imported!).getByRole('heading', { name: 'Beam status' })).toBeTruthy();
  });

  it("rejects a layout file for another model and keeps what's shown", async () => {
    await renderGrid();
    importFile('other.yaml', yamlLayout('other'));

    await screen.findByText("Couldn't import other.yaml");
    expect(screen.getByText(/layout for other \(streaming\), not demo \(streaming\)/)).toBeTruthy();
    expect(layoutPicker().textContent).toContain('Default');
  });
});

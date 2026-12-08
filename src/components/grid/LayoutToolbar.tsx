import {
  Button,
  Dropdown,
  InlineNotification,
  MenuItem,
  MenuItemDivider,
  Modal,
  OverflowMenu,
  Tag,
} from '@carbon/react';
import { useBlocker } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useDashboard } from './dashboard/dashboardContext';
import LayoutNameModal from './LayoutNameModal';
import {
  isDefaultLayout,
  type LayoutSummary,
  sameContent,
  uniqueName,
} from './persistence/document';
import { downloadLayout } from './persistence/files';
import type { SavedLayouts } from './persistence/useSavedLayouts';

type Confirmation = {
  heading: string;
  body: string;
  primaryButtonText: string;
  onConfirm: () => void;
  onCancel?: () => void;
};

const discardChanges = (onConfirm: () => void, onCancel?: () => void): Confirmation => ({
  heading: 'Discard unsaved changes?',
  body: 'Changes to the current layout that have not been saved will be lost.',
  primaryButtonText: 'Discard changes',
  onConfirm,
  onCancel,
});

/**
 * Edit toggle and the saved-layout controls: pick a layout, save, save as, rename, delete, discard
 * changes, export and import. Asks before throwing away unsaved changes, including when leaving the page.
 */
function LayoutToolbar({ saved }: { saved: SavedLayouts }) {
  const { isEditing, setIsEditing, content } = useDashboard();
  const { current, defaultLayout } = saved;
  const isDefault = isDefaultLayout(current);
  const dirty = !sameContent(content, current);

  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [naming, setNaming] = useState<'saveAs' | 'rename' | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const blocker = useBlocker({
    shouldBlockFn: ({ current: from, next }) => dirty && from.pathname !== next.pathname,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });

  /** Runs `action` now, or after confirming if it would lose unsaved changes. */
  const guard = (action: () => void) =>
    dirty ? setConfirmation(discardChanges(action)) : action();

  const options: LayoutSummary[] = [defaultLayout, ...saved.layouts];

  const importFile = async (file: File) => {
    const text = await file.text();
    guard(() => void saved.importText(text, file.name));
  };

  const shown: Confirmation | null =
    blocker.status === 'blocked'
      ? {
          ...discardChanges(blocker.proceed, blocker.reset),
          heading: 'Leave without saving?',
          primaryButtonText: 'Leave',
        }
      : confirmation;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ width: '16rem' }}>
          <Dropdown<LayoutSummary>
            id="layout-picker"
            titleText="Layout"
            label="Choose a layout"
            size="sm"
            items={options}
            itemToString={(item) =>
              item ? (isDefaultLayout(item) ? `${item.name} (default)` : item.name) : ''
            }
            // Always controlled: right after saving, the list may not include the new layout yet
            selectedItem={options.find((o) => o.id === current.id) ?? current}
            onChange={({ selectedItem }) => {
              if (selectedItem && selectedItem.id !== current.id) {
                guard(() => void saved.open(selectedItem.id));
              }
            }}
          />
        </div>
        <Button
          size="sm"
          kind="primary"
          disabled={isDefault || !dirty}
          onClick={() => void saved.save(content)}
        >
          Save
        </Button>
        <Button size="sm" kind="tertiary" onClick={() => setNaming('saveAs')}>
          Save as…
        </Button>
        <OverflowMenu label="More layout actions" size="sm" menuAlignment="bottom-end">
          <MenuItem
            label="Discard changes"
            disabled={!dirty}
            onClick={() => setConfirmation(discardChanges(saved.discard))}
          />
          <MenuItem label="Rename…" disabled={isDefault} onClick={() => setNaming('rename')} />
          <MenuItem
            label="Export YAML"
            onClick={() => downloadLayout({ ...current, ...content })}
          />
          <MenuItem label="Import YAML…" onClick={() => fileInput.current?.click()} />
          <MenuItemDivider />
          <MenuItem
            label="Delete"
            kind="danger"
            disabled={isDefault}
            onClick={() =>
              setConfirmation({
                heading: `Delete "${current.name}"?`,
                body: 'The layout will be removed from this browser. Export it first to keep a copy.',
                primaryButtonText: 'Delete',
                onConfirm: () => void saved.remove(),
              })
            }
          />
        </OverflowMenu>
        {dirty && (
          <Tag type="blue" size="sm">
            Unsaved changes
          </Tag>
        )}
        <div style={{ marginLeft: 'auto' }}>
          <Button
            size="sm"
            kind={isEditing ? 'primary' : 'secondary'}
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? 'Stop Editing' : 'Edit'}
          </Button>
        </div>
      </div>

      {saved.notice && (
        <InlineNotification
          kind={saved.notice.kind}
          title={saved.notice.title}
          subtitle={saved.notice.subtitle}
          lowContrast
          onClose={() => {
            saved.dismissNotice();
            return false;
          }}
        />
      )}

      <input
        ref={fileInput}
        type="file"
        accept=".yaml,.yml,.json"
        aria-label="Import layout file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importFile(file);
        }}
      />

      <Modal
        open={shown !== null}
        danger
        size="xs"
        modalHeading={shown?.heading}
        primaryButtonText={shown?.primaryButtonText}
        secondaryButtonText="Cancel"
        onRequestSubmit={() => {
          setConfirmation(null);
          shown?.onConfirm();
        }}
        onRequestClose={() => {
          setConfirmation(null);
          shown?.onCancel?.();
        }}
      >
        <p>{shown?.body}</p>
      </Modal>

      {naming && (
        <LayoutNameModal
          open
          heading={naming === 'saveAs' ? 'Save layout as' : 'Rename layout'}
          primaryButtonText={naming === 'saveAs' ? 'Save' : 'Rename'}
          initialName={
            naming === 'rename'
              ? current.name
              : uniqueName(isDefault ? 'My layout' : current.name, saved.takenNames())
          }
          takenNames={saved.takenNames(naming === 'rename' ? current.id : undefined)}
          onCancel={() => setNaming(null)}
          onSubmit={(name) => {
            setNaming(null);
            void (naming === 'saveAs' ? saved.saveAs(name, content) : saved.rename(name));
          }}
        />
      )}
    </div>
  );
}

export default LayoutToolbar;

import { Modal, TextInput } from '@carbon/react';
import { useState } from 'react';

type LayoutNameModalProps = {
  open: boolean;
  heading: string;
  primaryButtonText: string;
  /** Pre-filled name. */
  initialName: string;
  /** Names already used by other layouts of this model's mode. */
  takenNames: string[];
  onSubmit: (name: string) => void;
  onCancel: () => void;
};

/** Asks for a layout name that isn't empty or already taken. Remount it to reset the field. */
function LayoutNameModal({
  open,
  heading,
  primaryButtonText,
  initialName,
  takenNames,
  onSubmit,
  onCancel,
}: LayoutNameModalProps) {
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const taken = takenNames.some((n) => n.toLowerCase() === trimmed.toLowerCase());
  const valid = trimmed !== '' && !taken;

  return (
    <Modal
      open={open}
      size="xs"
      modalHeading={heading}
      primaryButtonText={primaryButtonText}
      secondaryButtonText="Cancel"
      primaryButtonDisabled={!valid}
      shouldSubmitOnEnter
      onRequestSubmit={() => valid && onSubmit(trimmed)}
      onRequestClose={onCancel}
    >
      <TextInput
        id="layout-name"
        labelText="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        invalid={taken}
        invalidText="Another layout already has this name."
        data-modal-primary-focus
      />
    </Modal>
  );
}

export default LayoutNameModal;

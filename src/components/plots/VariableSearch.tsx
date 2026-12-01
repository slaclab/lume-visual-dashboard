import { useState } from 'react';
import { ComboBox } from '@carbon/react';

import { highlightMatches, matchesSearch } from './search';

type Item = { id: string; kind?: string };

type VariableSearchProps<T extends Item> = {
  id: string;
  titleText: string;
  items: T[];
  selected: T | undefined;
  onSelect: (id: string) => void;
};

const label = (o: Item) => (o.kind ? `${o.id} (${o.kind})` : o.id);

/** A search box with a menu of variables. See `matchesSearch` for the search rules. */
function VariableSearch<T extends Item>({
  id,
  titleText,
  items,
  selected,
  onSelect,
}: VariableSearchProps<T>) {
  const [text, setText] = useState('');
  return (
    <ComboBox
      id={id}
      titleText={`${titleText} (type to search)`}
      placeholder="Search…"
      items={items}
      itemToString={(o) => (o ? label(o) : '')}
      selectedItem={selected ?? null}
      onChange={({ selectedItem }) => onSelect(selectedItem?.id ?? '')}
      shouldFilterItem={({ item, inputValue }) =>
        matchesSearch(`${item.id} ${item.kind ?? ''}`, inputValue ?? '')
      }
      itemToElement={(o) => <span>{highlightMatches(label(o), text)}</span>}
      onInputChange={(value) => setText(value ?? '')}
    />
  );
}

export default VariableSearch;

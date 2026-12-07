import { useState } from 'react';
import {
  Search,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@carbon/react';

import type { ScalarOutput } from '@api/lume-model/types';
import PlotEmpty from './PlotEmpty';
import { formatNumber } from './format';
import { highlightMatches, matchesSearch } from './search';

type ScalarListProps = {
  scalars: Record<string, ScalarOutput>;
};

/** Scalar variables as a table: id, value, unit. */
const ScalarList = ({ scalars }: ScalarListProps) => {
  const [filter, setFilter] = useState('');
  const all = Object.entries(scalars);
  if (all.length === 0) return <PlotEmpty>No scalar values.</PlotEmpty>;
  const entries = all.filter(([id]) => matchesSearch(id, filter));

  return (
    <div className="plot-scroll">
      <Search
        size="sm"
        labelText="Search"
        placeholder={`Search ${all.length} scalars (e.g. in20)`}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <Table size="sm" useZebraStyles aria-label="Scalar values">
        <TableHead>
          <TableRow>
            <TableHeader>ID</TableHeader>
            <TableHeader>Value</TableHeader>
            <TableHeader>Unit</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {entries.map(([id, scalar]) => (
            <TableRow key={id}>
              <TableCell>{highlightMatches(id, filter)}</TableCell>
              <TableCell className="numeric">{formatNumber(scalar.value)}</TableCell>
              <TableCell>{scalar.unit || '—'}</TableCell>
            </TableRow>
          ))}
          {entries.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3}>No scalar matches “{filter}”.</TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </div>
  );
};

export default ScalarList;

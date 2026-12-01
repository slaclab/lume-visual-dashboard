import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { highlightMatches, matchesSearch } from './search';

describe('matchesSearch', () => {
  it('finds a part anywhere in the text, ignoring case', () => {
    expect(matchesSearch('OTRS:IN20:621:Image', 'in20')).toBe(true);
    expect(matchesSearch('OTRS:IN20:621:Image', 'IMAGE')).toBe(true);
    expect(matchesSearch('QUAD:LI21:201', 'in20')).toBe(false);
  });

  it('needs every word, in any order', () => {
    expect(matchesSearch('OTRS:IN20:621:Image (array)', 'image in20')).toBe(true);
    expect(matchesSearch('OTRS:IN20:621:Image (array)', 'image li21')).toBe(false);
    expect(matchesSearch('anything', '  ')).toBe(true);
  });
});

describe('highlightMatches', () => {
  it('marks each match and keeps the original case', () => {
    const { container } = render(<span>{highlightMatches('OTRS:IN20:621', 'in20 621')}</span>);
    expect([...container.querySelectorAll('mark')].map((m) => m.textContent)).toEqual([
      'IN20',
      '621',
    ]);
  });

  it('does not break on special characters', () => {
    const { container } = render(<span>{highlightMatches('a.b(c)', '(c')}</span>);
    expect(container.querySelector('mark')?.textContent).toBe('(c');
  });
});

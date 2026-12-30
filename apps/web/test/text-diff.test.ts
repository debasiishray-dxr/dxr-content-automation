import { describe, expect, it } from 'vitest';
import { computeLineDiff } from '../src/lib/text-diff';

describe('computeLineDiff', () => {
  it('returns equal lines when strings match', () => {
    expect(computeLineDiff('line 1\nline 2', 'line 1\nline 2')).toEqual([
      { kind: 'equal', text: 'line 1' },
      { kind: 'equal', text: 'line 2' },
    ]);
  });

  it('detects added, removed, and unchanged lines cleanly', () => {
    const diff = computeLineDiff('alpha\nbeta\ngamma', 'alpha\nbeta edited\ngamma\ndelta');
    expect(diff).toEqual([
      { kind: 'equal', text: 'alpha' },
      { kind: 'removed', text: 'beta' },
      { kind: 'added', text: 'beta edited' },
      { kind: 'equal', text: 'gamma' },
      { kind: 'added', text: 'delta' },
    ]);
  });

  it('handles empty snapshots cleanly', () => {
    expect(computeLineDiff('', '')).toEqual([]);
    expect(computeLineDiff('', 'new line')).toEqual([{ kind: 'added', text: 'new line' }]);
  });
});

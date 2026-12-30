export type DiffLineKind = 'equal' | 'added' | 'removed';

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
}

/**
 * Computes a clean line-by-line diff between a previous text snapshot and the current text
 * using longest common subsequence (LCS). Falls back to simple removed/added output for very
 * large texts to keep the browser responsive.
 */
export function computeLineDiff(before: string, after: string): DiffLine[] {
  if (before === after) {
    return before ? before.split('\n').map((text) => ({ kind: 'equal' as const, text })) : [];
  }

  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');

  if (a.length * b.length > 40_000) {
    return [
      ...a.map((text) => ({ kind: 'removed' as const, text })),
      ...b.map((text) => ({ kind: 'added' as const, text })),
    ];
  }

  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );

  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i]![j] = 1 + dp[i + 1]![j + 1]!;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      result.push({ kind: 'equal', text: a[i]! });
      i += 1;
      j += 1;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      result.push({ kind: 'removed', text: a[i]! });
      i += 1;
    } else {
      result.push({ kind: 'added', text: b[j]! });
      j += 1;
    }
  }
  while (i < a.length) {
    result.push({ kind: 'removed', text: a[i]! });
    i += 1;
  }
  while (j < b.length) {
    result.push({ kind: 'added', text: b[j]! });
    j += 1;
  }

  return result;
}

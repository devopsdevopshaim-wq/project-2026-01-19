import type { MetricField } from '@/data/types';

/** Reads a dotted path ("eval.combined.acc", "games.length") from a JSON value. */
export function readPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const part of path.split('.')) {
    if (cur == null) return undefined;
    if (part === 'length' && Array.isArray(cur)) return cur.length;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

const nf = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 3 });
const pf = new Intl.NumberFormat('he-IL', { style: 'percent', maximumFractionDigits: 1 });
const df = new Intl.DateTimeFormat('he-IL', { dateStyle: 'medium' });

export function formatMetric(value: unknown, format: MetricField['format'] = 'text'): string {
  if (value === undefined || value === null || value === '') return 'אין נתון';
  if (format === 'number' && typeof value === 'number') return nf.format(value);
  if (format === 'percent' && typeof value === 'number') return pf.format(value);
  if (format === 'date' && typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : df.format(d);
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

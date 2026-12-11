import { Period } from '../core/models';

export function completeMonthsBefore(projectStart: string | null, months: number): Period | null {
  if (!projectStart || !/^\d{4}-\d{2}-\d{2}$/.test(projectStart)) return null;
  const first = new Date(`${projectStart}T00:00:00Z`);
  if (Number.isNaN(first.valueOf()) || first.toISOString().slice(0, 10) !== projectStart)
    return null;
  first.setUTCDate(1);
  const start = new Date(first);
  start.setUTCMonth(start.getUTCMonth() - months);
  const end = new Date(first);
  end.setUTCDate(0);
  if (start.getUTCFullYear() < 1) return null;
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

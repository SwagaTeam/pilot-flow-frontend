import { completeMonthsBefore } from './period';

describe('Accounting periods before a project', () => {
  it('uses complete months even when a project starts in the middle of a month', () => {
    expect(completeMonthsBefore('2026-11-17', 12)).toEqual({
      start: '2025-11-01',
      end: '2026-10-31',
    });
    expect(completeMonthsBefore('2026-11-17', 6)).toEqual({
      start: '2026-05-01',
      end: '2026-10-31',
    });
  });
  it('handles year boundaries and leap years', () => {
    expect(completeMonthsBefore('2026-01-01', 6)).toEqual({
      start: '2025-07-01',
      end: '2025-12-31',
    });
    expect(completeMonthsBefore('2024-03-01', 6)?.end).toBe('2024-02-29');
  });
  it('does not propose periods for invalid or empty dates', () => {
    expect(completeMonthsBefore(null, 12)).toBeNull();
    expect(completeMonthsBefore('2026-02-31', 12)).toBeNull();
    expect(completeMonthsBefore('0001-01-01', 12)).toBeNull();
  });
});

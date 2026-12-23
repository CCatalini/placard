import { describe, expect, it } from 'vitest';

import { daysBetween, toBuenosAiresDate } from './calendar';

describe('toBuenosAiresDate', () => {
  it('is still the same day at 23:59 in Buenos Aires, when UTC is already tomorrow', () => {
    expect(toBuenosAiresDate(new Date('2026-12-24T02:59:00Z'))).toBe('2026-12-23');
  });

  it('changes at midnight in Buenos Aires', () => {
    expect(toBuenosAiresDate(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01-01');
  });
});

describe('daysBetween', () => {
  it('counts calendar days across months and years', () => {
    expect(daysBetween('2026-12-23', '2026-12-23')).toBe(0);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-11-08', '2026-12-23')).toBe(45);
  });
});

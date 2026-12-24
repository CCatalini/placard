import { describe, expect, it } from 'vitest';

import { getDirections, toggleDirection } from './options';

describe('getDirections', () => {
  const offered = (...days: (string | null)[]) =>
    getDirections(
      days.map((lastWornOn) => ({ lastWornOn })),
      '2026-12-24',
    ).map(({ value }) => value);

  it('offers only what some garment suits', () => {
    expect(offered('2026-12-17')).toContain('recent');
    expect(offered('2026-12-16')).not.toContain('recent');
    expect(offered('2026-11-24')).not.toContain('unused');
    expect(offered('2026-11-23')).toContain('unused');
    expect(offered(null)).toContain('unused');
  });
});

describe('toggleDirection', () => {
  it('replaces the opposite and keeps the rest', () => {
    expect(toggleDirection(['relaxed', 'recent'], 'dressier')).toEqual(['recent', 'dressier']);
    expect(toggleDirection(['recent'], 'recent')).toEqual([]);
  });
});

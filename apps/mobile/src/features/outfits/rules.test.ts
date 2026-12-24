import { describe, expect, it } from 'vitest';

import { canBuildOutfit } from './rules';

describe('canBuildOutfit', () => {
  const dress = { id: 'vestido', category: 'dress' } as const;
  const top = { id: 'remera', category: 'top' } as const;
  const bottom = { id: 'jean', category: 'bottom' } as const;

  it('needs a dress, or a top and a bottom', () => {
    expect(canBuildOutfit([top], null)).toBe(false);
    expect(canBuildOutfit([dress], null)).toBe(true);
    expect(canBuildOutfit([top, bottom], null)).toBe(true);
  });

  it('needs a pair for the fixed garment', () => {
    expect(canBuildOutfit([dress, top], 'remera')).toBe(false);
    expect(canBuildOutfit([dress, top], 'vestido')).toBe(true);
  });
});

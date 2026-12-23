import { describe, expect, it } from 'vitest';

import { getGarmentTitle } from './title';

describe('getGarmentTitle', () => {
  it('uses the name when there is one', () => {
    const garment = { name: 'Jean recto', category: 'bottom', color_name: 'Azul' } as const;
    expect(getGarmentTitle(garment)).toBe('Jean recto');
  });

  it('describes a garment without a name', () => {
    const garment = { name: null, category: 'outerwear' } as const;
    expect(getGarmentTitle({ ...garment, color_name: 'Azul' })).toBe('Abrigo · Azul');
    expect(getGarmentTitle({ ...garment, color_name: null })).toBe('Abrigo');
  });
});

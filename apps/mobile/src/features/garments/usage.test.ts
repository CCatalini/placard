import { describe, expect, it } from 'vitest';

import { describeUsage, isForgotten } from './usage';

const today = '2026-12-23';

describe('isForgotten', () => {
  it('includes garments never worn', () => {
    expect(isForgotten({ wearCount: 0, lastWornOn: null }, today)).toBe(true);
  });

  it('starts after 45 days, not on day 45', () => {
    expect(isForgotten({ wearCount: 1, lastWornOn: '2026-11-08' }, today)).toBe(false);
    expect(isForgotten({ wearCount: 1, lastWornOn: '2026-11-07' }, today)).toBe(true);
  });

  it('leaves out what was worn today', () => {
    expect(isForgotten({ wearCount: 1, lastWornOn: today }, today)).toBe(false);
  });
});

describe('describeUsage', () => {
  it.each([
    [{ wearCount: 0, lastWornOn: null }, 'Todavía no la usaste'],
    [{ wearCount: 1, lastWornOn: '2026-12-23' }, 'La usaste 1 vez. Último uso: hoy.'],
    [{ wearCount: 2, lastWornOn: '2026-12-22' }, 'La usaste 2 veces. Último uso: ayer.'],
    [{ wearCount: 5, lastWornOn: '2026-12-13' }, 'La usaste 5 veces. Último uso: hace 10 días.'],
  ])('describes %o', (usage, text) => {
    expect(describeUsage(usage, today)).toBe(text);
  });
});

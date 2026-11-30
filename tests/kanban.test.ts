import { describe, it, expect } from 'vitest';
import { LEAD_TEMPERATURES, parseLeadTemperature } from '../server/leadTemperature';

describe('parseLeadTemperature', () => {
  it('aceita as 4 temperaturas', () => {
    expect(LEAD_TEMPERATURES).toHaveLength(4);
    for (const t of LEAD_TEMPERATURES) {
      expect(parseLeadTemperature(t)).toBe(t);
    }
  });

  it('recusa valores inválidos', () => {
    for (const raw of ['frio', '', null, undefined, 123]) {
      expect(parseLeadTemperature(raw)).toBeNull();
    }
  });
});

import { describe, it, expect } from 'vitest';
import {
  MAX_REGIONS_PER_ITEM,
  REGION_ID_PATTERN,
  describeRegions,
  getRegionMap,
  isKnownRegionId,
  normalizeRegionIds,
  regionLabel,
  toggleRegion,
} from '../src/lib/regionMaps';
import { validateQuoteItem } from '../server/quotes.js';
import { verticals } from '../src/config/verticals';

const KINDS = ['dental', 'corpo', 'animal', 'veiculo'] as const;

describe('mapas de regiões', () => {
  it("'nenhum' não tem mapa", () => {
    expect(getRegionMap('nenhum')).toBeNull();
  });

  it('o odontograma tem os 32 dentes permanentes, sem repetir', () => {
    const map = getRegionMap('dental')!;
    expect(map.regions).toHaveLength(32);
    const numbers = map.regions.map((r) => Number(r.id.replace('dente-', ''))).sort((a, b) => a - b);
    const expected = [
      ...[11, 12, 13, 14, 15, 16, 17, 18],
      ...[21, 22, 23, 24, 25, 26, 27, 28],
      ...[31, 32, 33, 34, 35, 36, 37, 38],
      ...[41, 42, 43, 44, 45, 46, 47, 48],
    ];
    expect(numbers).toEqual(expected);
  });

  it('todo código tem o formato aceito pelo banco e nenhum se repete entre os mapas', () => {
    const all: string[] = [];
    for (const k of KINDS) {
      for (const r of getRegionMap(k)!.regions) {
        expect(REGION_ID_PATTERN.test(r.id)).toBe(true);
        expect(r.label.length).toBeGreaterThan(0);
        all.push(r.id);
      }
    }
    expect(new Set(all).size).toBe(all.length);
  });

  it('todo mapa cabe no limite de regiões por item', () => {
    for (const k of KINDS) {
      expect(getRegionMap(k)!.regions.length).toBeLessThanOrEqual(MAX_REGIONS_PER_ITEM);
    }
  });

  it('toda vertical aponta para um mapa que existe (ou para nenhum)', () => {
    for (const v of Object.values(verticals)) {
      if (v.mapaRegioes === 'nenhum') expect(getRegionMap(v.mapaRegioes)).toBeNull();
      else expect(getRegionMap(v.mapaRegioes)).not.toBeNull();
    }
  });
});

describe('funções de região', () => {
  it('reconhece e nomeia códigos', () => {
    expect(isKnownRegionId('dente-18')).toBe(true);
    expect(isKnownRegionId('dente-99')).toBe(false);
    expect(isKnownRegionId(18)).toBe(false);
    expect(regionLabel('corpo-torax')).toBe('Tórax');
    expect(regionLabel('codigo-antigo')).toBe('codigo-antigo');
  });

  it('toggleRegion liga e desliga sem mexer na lista original', () => {
    const base = ['dente-11'];
    expect(toggleRegion(base, 'dente-12')).toEqual(['dente-11', 'dente-12']);
    expect(toggleRegion(base, 'dente-11')).toEqual([]);
    expect(base).toEqual(['dente-11']);
  });

  it('describeRegions agrupa os dentes', () => {
    expect(describeRegions([])).toBe('');
    expect(describeRegions(['dente-11'])).toBe('Dente 11');
    expect(describeRegions(['dente-11', 'dente-12'])).toBe('Dentes 11, 12');
    expect(describeRegions(['corpo-torax', 'corpo-abdome'])).toBe('Tórax, Abdome');
  });
});

describe('normalizeRegionIds', () => {
  it('ausente, nulo ou vazio = nenhuma região', () => {
    for (const raw of [undefined, null, []]) {
      const r = normalizeRegionIds(raw);
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.value).toEqual([]);
    }
  });

  it('aceita códigos válidos e tira repetidos mantendo a ordem', () => {
    const r = normalizeRegionIds(['dente-18', 'dente-11', 'dente-18']);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual(['dente-18', 'dente-11']);
  });

  it('recusa o que não é lista', () => {
    expect(normalizeRegionIds('dente-18').ok).toBe(false);
    expect(normalizeRegionIds({}).ok).toBe(false);
  });

  it('recusa código desconhecido, fora do formato ou que não é texto', () => {
    expect(normalizeRegionIds(['dente-99']).ok).toBe(false);
    expect(normalizeRegionIds(['DENTE 18']).ok).toBe(false);
    expect(normalizeRegionIds([18]).ok).toBe(false);
    expect(normalizeRegionIds([null]).ok).toBe(false);
  });

  it('recusa lista acima do limite', () => {
    const many = Array.from({ length: MAX_REGIONS_PER_ITEM + 1 }, () => 'dente-11');
    expect(normalizeRegionIds(many).ok).toBe(false);
  });
});

describe('validateQuoteItem com regiões', () => {
  const base = {
    description: 'Restauração',
    quantity: 1,
    unit_price_cents: 15000,
    cost_cents: 3000,
    catalog_item_id: null,
  };

  it('sem regiões vira lista vazia', () => {
    const r = validateQuoteItem(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.regions).toEqual([]);
  });

  it('aceita regiões válidas', () => {
    const r = validateQuoteItem({ ...base, regions: ['dente-16', 'dente-17'] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.regions).toEqual(['dente-16', 'dente-17']);
  });

  it('recusa região desconhecida', () => {
    expect(validateQuoteItem({ ...base, regions: ['dente-00'] }).ok).toBe(false);
  });

  it('recusa regiões que não são lista', () => {
    expect(validateQuoteItem({ ...base, regions: 'dente-16' }).ok).toBe(false);
  });
});

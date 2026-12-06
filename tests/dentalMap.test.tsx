/**
 * Etapa 7b — Odontograma novo (faces, dentes de leite, regiões da boca).
 * Vitest — roda com npm run test:dental
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import {
  DECIDUOUS_TEETH,
  DENTAL_FACES,
  DENTAL_GROUPS,
  MAX_REGIONS_PER_ITEM,
  REGION_ID_PATTERN,
  describeRegions,
  dentalRows,
  getRegionMap,
  isKnownRegionId,
  isToothMarked,
  normalizeRegionIds,
  parseToothRegion,
  regionLabel,
  toggleToothFace,
  toggleWholeTooth,
  toothFaceIds,
  toothKind,
} from '../src/lib/regionMaps';
import { validateQuoteItem } from '../server/quotes.js';
import { DentalMap } from '../src/components/regions/DentalMap';
import { RegionMap } from '../src/components/regions/RegionMap';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('códigos novos do odontograma', () => {
  it('os 32 dentes permanentes continuam sendo as regiões do mapa', () => {
    expect(getRegionMap('dental')!.regions).toHaveLength(32);
  });

  it('dentes de leite: 20 dentes, de 51 a 85, sem repetir', () => {
    expect(DECIDUOUS_TEETH).toHaveLength(20);
    expect(new Set(DECIDUOUS_TEETH).size).toBe(20);
    for (const t of DECIDUOUS_TEETH) {
      expect(t >= 51 && t <= 85).toBe(true);
      expect(isKnownRegionId(`dente-${t}`)).toBe(true);
    }
  });

  it('as fileiras têm 16 dentes (permanentes) e 10 (decíduos)', () => {
    expect(dentalRows(false).map((r) => r.length)).toEqual([16, 16]);
    expect(dentalRows(true).map((r) => r.length)).toEqual([10, 10]);
  });

  it('toda face e todo grupo tem código no formato do banco e é conhecido', () => {
    const permanent = dentalRows(false).flat();
    for (const t of [...permanent, ...DECIDUOUS_TEETH]) {
      for (const id of toothFaceIds(t)) {
        expect(REGION_ID_PATTERN.test(id)).toBe(true);
        expect(isKnownRegionId(id)).toBe(true);
      }
    }
    for (const g of DENTAL_GROUPS) {
      expect(REGION_ID_PATTERN.test(g.id)).toBe(true);
      expect(isKnownRegionId(g.id)).toBe(true);
    }
    expect(DENTAL_FACES).toHaveLength(5);
  });

  it('dente que não existe continua recusado', () => {
    expect(isKnownRegionId('dente-19')).toBe(false);
    expect(isKnownRegionId('dente-56')).toBe(false);
    expect(isKnownRegionId('dente-16-x')).toBe(false);
    expect(isKnownRegionId('dente-99-m')).toBe(false);
  });

  it('nomes legíveis', () => {
    expect(regionLabel('dente-16-oi')).toBe('Dente 16 (O/I)');
    expect(regionLabel('dente-16-lp')).toBe('Dente 16 (L/P)');
    expect(regionLabel('dente-55')).toBe('Dente 55');
    expect(regionLabel('regiao-arcada-superior')).toBe('Arcada superior');
  });

  it('o servidor aceita os códigos novos e recusa os inventados', () => {
    expect(normalizeRegionIds(['dente-16-oi', 'dente-55', 'regiao-maxila']).ok).toBe(true);
    expect(normalizeRegionIds(['dente-16-zz']).ok).toBe(false);
    const base = { description: 'Restauração', quantity: 1, unit_price_cents: 15000, cost_cents: 3000, catalog_item_id: null };
    const ok = validateQuoteItem({ ...base, regions: ['dente-16-oi', 'dente-16-m'] });
    expect(ok.ok).toBe(true);
    expect(validateQuoteItem({ ...base, regions: ['dente-16-zz'] }).ok).toBe(false);
  });
});

describe('formato do dente', () => {
  it('permanentes', () => {
    expect(toothKind(11)).toBe('incisor');
    expect(toothKind(13)).toBe('canine');
    expect(toothKind(14)).toBe('premolar');
    expect(toothKind(25)).toBe('premolar');
    expect(toothKind(36)).toBe('molar');
    expect(toothKind(48)).toBe('molar');
  });
  it('de leite', () => {
    expect(toothKind(51)).toBe('incisor');
    expect(toothKind(53)).toBe('canine');
    expect(toothKind(54)).toBe('molar');
    expect(toothKind(85)).toBe('molar');
  });
});

describe('marcar dente inteiro e faces', () => {
  it('lê o código de um dente', () => {
    expect(parseToothRegion('dente-16')).toEqual({ tooth: 16, face: null });
    expect(parseToothRegion('dente-16-oi')?.face?.key).toBe('O/I');
    expect(parseToothRegion('corpo-torax')).toBeNull();
  });

  it('marcar o dente inteiro tira as faces soltas do mesmo dente', () => {
    const next = toggleWholeTooth(['dente-16-m', 'dente-16-oi', 'dente-21-v'], 16);
    expect(next).toEqual(['dente-21-v', 'dente-16']);
  });

  it('desmarcar o dente inteiro só tira ele', () => {
    expect(toggleWholeTooth(['dente-16', 'dente-21'], 16)).toEqual(['dente-21']);
  });

  it('marcar uma face tira o dente inteiro', () => {
    expect(toggleToothFace(['dente-16', 'dente-21'], 16, 'O/I')).toEqual(['dente-21', 'dente-16-oi']);
  });

  it('desmarcar uma face só tira ela', () => {
    expect(toggleToothFace(['dente-16-oi', 'dente-16-m'], 16, 'O/I')).toEqual(['dente-16-m']);
  });

  it('não altera a lista recebida', () => {
    const base = ['dente-16'];
    toggleWholeTooth(base, 21);
    toggleToothFace(base, 16, 'M');
    expect(base).toEqual(['dente-16']);
  });

  it('isToothMarked vale para o dente inteiro e para qualquer face', () => {
    expect(isToothMarked(['dente-16'], 16)).toBe(true);
    expect(isToothMarked(['dente-16-d'], 16)).toBe(true);
    expect(isToothMarked(['dente-17'], 16)).toBe(false);
  });

  it('describeRegions: dente inteiro, faces e grupos', () => {
    expect(describeRegions(['dente-11', 'dente-12'])).toBe('Dentes 11, 12');
    expect(describeRegions(['dente-16-oi', 'dente-16-m'])).toBe('Dente 16 (O/I, M)');
    expect(describeRegions(['dente-16-oi', 'dente-21-v'])).toBe('Dente 16 (O/I), Dente 21 (V)');
    expect(describeRegions(['dente-11', 'dente-16-oi', 'regiao-maxila'])).toBe('Dente 11, Dente 16 (O/I), Maxila');
    expect(describeRegions(['corpo-torax', 'corpo-abdome'])).toBe('Tórax, Abdome');
  });
});

describe('DentalMap (renderização estática)', () => {
  const render = (selected: string[], readOnly = false) =>
    renderToStaticMarkup(React.createElement(DentalMap, { selected, readOnly }));

  it('mostra as duas dentições e a legenda', () => {
    const html = render([]);
    expect(html).toContain('Permanentes');
    expect(html).toContain('Decíduos');
    expect(html).toContain('Sem marcação');
    expect(html).toContain('Marcado');
  });

  it('não inventa estado de tratamento (Em aberto / Finalizado)', () => {
    const html = render(['dente-16']);
    expect(html).not.toContain('Em aberto');
    expect(html).not.toContain('Finalizado');
  });

  it('desenha os 32 dentes permanentes', () => {
    const html = render([]);
    expect((html.match(/aria-label="Dente \d\d"/g) ?? []).length).toBe(32);
  });

  it('mostra os 6 botões de região da boca', () => {
    const html = render([]);
    for (const g of DENTAL_GROUPS) expect(html).toContain(g.label);
  });

  it('botão de região marcada fica pressionado', () => {
    expect(render(['regiao-maxila'])).toContain('aria-pressed="true"');
  });

  it('só leitura: dentes e regiões ficam desabilitados', () => {
    const html = render(['dente-16'], true);
    expect((html.match(/disabled=""/g) ?? []).length).toBeGreaterThanOrEqual(32 + DENTAL_GROUPS.length);
  });

  it('RegionMap usa o DentalMap só no odontograma; corpo continua com o desenho antigo', () => {
    const dental = renderToStaticMarkup(React.createElement(RegionMap, { kind: 'dental', selected: ['dente-16-oi'] }));
    expect(dental).toContain('Permanentes');
    expect(dental).toContain('Dente 16 (O/I)');
    const corpo = renderToStaticMarkup(React.createElement(RegionMap, { kind: 'corpo', selected: [] }));
    expect(corpo).not.toContain('Permanentes');
    expect(corpo).toContain('Cabeça');
  });
});

describe('arquivos novos respeitam as regras do projeto', () => {
  for (const f of ['src/components/regions/DentalMap.tsx', 'src/components/regions/ToothIllustration.tsx']) {
    it(`${f} sem rede, sem armazenamento local e sem VITE_`, () => {
      const c = read(f);
      for (const bad of ['fetch(', 'localStorage', 'sessionStorage', 'VITE_', 'setInterval', 'parseFloat', 'toFixed(']) {
        expect(c).not.toContain(bad);
      }
    });
  }

  it('o limite por item continua em 40 (igual ao banco)', () => {
    expect(MAX_REGIONS_PER_ITEM).toBe(40);
    expect(read('src/components/regions/DentalMap.tsx')).toContain('MAX_REGIONS_PER_ITEM');
  });
});

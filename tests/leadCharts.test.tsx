/**
 * Etapa 6a-3 — Gráficos dos Indicadores (só dados reais dos leads).
 * Vitest — roda com npm run test:lead-charts
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import {
  LEAD_CHART_DAYS,
  barPercent,
  dateToDayString,
  lastDays,
  leadsByStatus,
  leadsByTemperature,
  leadsPerDay,
  parseLeadDate,
} from '../src/lib/leadCharts';
import { LeadCharts } from '../src/components/dashboard/LeadCharts';
import type { LeadItem } from '../src/types';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

function lead(over: Partial<LeadItem> = {}): LeadItem {
  return {
    id: 'l1',
    nome: 'Fulana',
    temperatura: 'MORNO',
    intencao: 'CURIOSIDADE',
    status: 'em_atendimento',
    dataCriacao: '05/12/2026',
    ultimaMensagem: '',
    mensagensTotal: 1,
    ...over,
  } as LeadItem;
}

describe('datas dos leads', () => {
  it('lê dd/mm/aaaa (com ou sem zero) e aaaa-mm-dd', () => {
    expect(parseLeadDate('05/12/2026')).toBe('2026-12-05');
    expect(parseLeadDate('5/1/2026')).toBe('2026-01-05');
    expect(parseLeadDate('2026-12-05')).toBe('2026-12-05');
    expect(parseLeadDate('2026-12-05T10:30:00Z')).toBe('2026-12-05');
  });
  it('recusa o que não dá para entender e dia que não existe', () => {
    expect(parseLeadDate('')).toBeNull();
    expect(parseLeadDate('ontem')).toBeNull();
    expect(parseLeadDate('31/02/2026')).toBeNull();
    expect(parseLeadDate(undefined)).toBeNull();
    expect(parseLeadDate(20261205)).toBeNull();
  });
  it('dateToDayString usa o dia local (não UTC)', () => {
    expect(dateToDayString(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05');
  });
  it('lastDays: 14 dias terminando hoje, atravessando mês e ano', () => {
    const days = lastDays('2027-01-03');
    expect(days).toHaveLength(LEAD_CHART_DAYS);
    expect(days[0]).toBe('2026-12-21');
    expect(days[days.length - 1]).toBe('2027-01-03');
  });
});

describe('leads por dia', () => {
  it('conta por dia, zera os dias sem lead e mantém a ordem', () => {
    const r = leadsPerDay(
      [lead({ dataCriacao: '05/12/2026' }), lead({ dataCriacao: '05/12/2026' }), lead({ dataCriacao: '03/12/2026' })],
      '2026-12-05'
    );
    expect(r.points).toHaveLength(14);
    expect(r.points[13]).toEqual({ date: '2026-12-05', label: '05/12', count: 2 });
    expect(r.points[11].count).toBe(1);
    expect(r.points.filter((p) => p.count === 0)).toHaveLength(12);
    expect(r.total).toBe(3);
    expect(r.undated).toBe(0);
    expect(r.outside).toBe(0);
  });
  it('lead antigo, futuro ou sem data legível não entra no gráfico, mas é contado à parte', () => {
    const r = leadsPerDay(
      [lead({ dataCriacao: '01/01/2026' }), lead({ dataCriacao: '10/12/2026' }), lead({ dataCriacao: 'xx' }), lead()],
      '2026-12-05'
    );
    expect(r.total).toBe(1);
    expect(r.outside).toBe(2);
    expect(r.undated).toBe(1);
  });
  it('sem leads: tudo zero (nada inventado)', () => {
    const r = leadsPerDay([], '2026-12-05');
    expect(r.total).toBe(0);
    expect(r.points.every((p) => p.count === 0)).toBe(true);
  });
});

describe('leads por situação e temperatura', () => {
  const leads = [
    lead({ status: 'em_atendimento', temperatura: 'FRIO' }),
    lead({ status: 'ganho_fechado', temperatura: 'PRONTO' }),
    lead({ status: 'ganho_fechado', temperatura: 'QUENTE' }),
    lead({ status: 'recuperacao', temperatura: 'QUENTE' }),
  ];
  it('as 4 situações sempre aparecem, na mesma ordem', () => {
    const rows = leadsByStatus(leads);
    expect(rows.map((r) => r.key)).toEqual(['em_atendimento', 'encaminhado_humano', 'recuperacao', 'ganho_fechado']);
    expect(rows.map((r) => r.count)).toEqual([1, 0, 1, 2]);
  });
  it('as 4 temperaturas, do frio ao pronto', () => {
    const rows = leadsByTemperature(leads);
    expect(rows.map((r) => r.key)).toEqual(['FRIO', 'MORNO', 'QUENTE', 'PRONTO']);
    expect(rows.map((r) => r.count)).toEqual([1, 0, 2, 1]);
  });
  it('a soma bate com o total de leads', () => {
    expect(leadsByStatus(leads).reduce((s, r) => s + r.count, 0)).toBe(leads.length);
    expect(leadsByTemperature(leads).reduce((s, r) => s + r.count, 0)).toBe(leads.length);
  });
  it('barPercent: zero é zero, e há mínimo de 3%', () => {
    expect(barPercent(0, 10)).toBe(0);
    expect(barPercent(5, 0)).toBe(0);
    expect(barPercent(1, 1000)).toBe(3);
    expect(barPercent(10, 10)).toBe(100);
  });
});

describe('LeadCharts (renderização estática)', () => {
  it('sem leads: aviso, nenhum gráfico', () => {
    const html = renderToStaticMarkup(React.createElement(LeadCharts, { leads: [], today: '2026-12-05' }));
    expect(html).toContain('Ainda não há leads');
    expect(html).not.toContain('role="img"');
  });
  it('com leads: 3 gráficos reais e o total certo', () => {
    const html = renderToStaticMarkup(
      React.createElement(LeadCharts, {
        leads: [lead(), lead({ id: 'l2', status: 'ganho_fechado', temperatura: 'PRONTO' })],
        today: '2026-12-05',
      })
    );
    expect(html).toContain('Leads por dia');
    expect(html).toContain('Leads por situação');
    expect(html).toContain('Leads por temperatura');
    expect(html).toContain('2 leads no período');
    expect(html).toContain('Fechados (ganhos)');
  });
  it('lead sem data legível gera aviso', () => {
    const html = renderToStaticMarkup(
      React.createElement(LeadCharts, { leads: [lead({ dataCriacao: '???' })], today: '2026-12-05' })
    );
    expect(html).toContain('1 lead ficou fora');
  });
});

describe('arquivos e ligação na tela', () => {
  it('lib e componente sem rede, armazenamento local ou número de exemplo', () => {
    for (const f of ['src/lib/leadCharts.ts', 'src/components/dashboard/LeadCharts.tsx']) {
      const c = read(f);
      for (const bad of ['fetch(', 'localStorage', 'sessionStorage', 'VITE_', 'setInterval', 'Math.random', 'parseFloat', 'toFixed(', 'PREVIEW_']) {
        expect(c).not.toContain(bad);
      }
    }
  });
  it('o painel mostra os gráficos só fora da demonstração', () => {
    const c = read('src/components/CompanyDashboardPanel.tsx');
    expect(c).toContain("import { LeadCharts } from './dashboard/LeadCharts'");
    expect(c).toContain('{!isDemoMode && <LeadCharts leads={leads} />}');
  });
});

// Gráficos dos leads (Indicadores, 6a-3). Funções PURAS: só contam os leads que já existem.
// Nada de número de exemplo: se não há lead, não há barra. Sem rede, sem armazenamento local.

import type { LeadItem, LeadTemperature } from '../types';

/** Quantos dias o gráfico "Leads por dia" mostra (hoje e os 13 anteriores). */
export const LEAD_CHART_DAYS = 14;

export type LeadDayPoint = {
  /** Dia no formato AAAA-MM-DD. */
  date: string;
  /** Rótulo curto para o eixo: dd/mm. */
  label: string;
  count: number;
};

export type LeadCountRow = { key: string; label: string; count: number };

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Dia de calendário (AAAA-MM-DD) de uma data, pelo relógio local. Não usa toISOString (que vira UTC). */
export function dateToDayString(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Lê a data de criação do lead. O app guarda "dd/mm/aaaa" (formato pt-BR); também aceita "aaaa-mm-dd...".
 * Devolve AAAA-MM-DD, ou null se não der para entender (ou se o dia não existe, como 31/02).
 */
export function parseLeadDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  let y: number;
  let m: number;
  let d: number;
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (br) {
    d = Number(br[1]);
    m = Number(br[2]);
    y = Number(br[3]);
  } else if (iso) {
    y = Number(iso[1]);
    m = Number(iso[2]);
    d = Number(iso[3]);
  } else {
    return null;
  }
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/** Os `count` dias terminando em `today` (AAAA-MM-DD), do mais antigo ao mais novo. */
export function lastDays(today: string, count: number = LEAD_CHART_DAYS): string[] {
  const [y, m, d] = today.split('-').map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const day = new Date(Date.UTC(y, m - 1, d - i));
    out.push(`${day.getUTCFullYear()}-${pad2(day.getUTCMonth() + 1)}-${pad2(day.getUTCDate())}`);
  }
  return out;
}

/**
 * Leads criados em cada um dos últimos dias. Dias sem lead ficam com zero.
 * `undated` = leads cuja data não deu para ler (ficam fora do gráfico, mas a tela avisa).
 * `outside` = leads com data válida fora da janela (mais antigos, ou no futuro).
 */
export function leadsPerDay(
  leads: readonly Pick<LeadItem, 'dataCriacao'>[],
  today: string,
  count: number = LEAD_CHART_DAYS
): { points: LeadDayPoint[]; total: number; undated: number; outside: number } {
  const days = lastDays(today, count);
  const counts = new Map<string, number>(days.map((d) => [d, 0]));
  let undated = 0;
  let outside = 0;
  for (const lead of leads) {
    const day = parseLeadDate(lead.dataCriacao);
    if (day === null) {
      undated += 1;
    } else if (counts.has(day)) {
      counts.set(day, (counts.get(day) ?? 0) + 1);
    } else {
      outside += 1;
    }
  }
  const points = days.map((date) => ({
    date,
    label: `${date.slice(8, 10)}/${date.slice(5, 7)}`,
    count: counts.get(date) ?? 0,
  }));
  return { points, total: points.reduce((sum, p) => sum + p.count, 0), undated, outside };
}

const STATUS_ORDER: ReadonlyArray<{ key: LeadItem['status']; label: string }> = [
  { key: 'em_atendimento', label: 'Em atendimento' },
  { key: 'encaminhado_humano', label: 'Com a equipe (humano)' },
  { key: 'recuperacao', label: 'Em recuperação' },
  { key: 'ganho_fechado', label: 'Fechados (ganhos)' },
];

/** Quantos leads em cada situação, sempre as 4 situações, nessa ordem. */
export function leadsByStatus(leads: readonly Pick<LeadItem, 'status'>[]): LeadCountRow[] {
  return STATUS_ORDER.map(({ key, label }) => ({
    key,
    label,
    count: leads.filter((l) => l.status === key).length,
  }));
}

const TEMPERATURE_ORDER: ReadonlyArray<{ key: LeadTemperature; label: string }> = [
  { key: 'FRIO', label: 'Frio' },
  { key: 'MORNO', label: 'Morno' },
  { key: 'QUENTE', label: 'Quente' },
  { key: 'PRONTO', label: 'Pronto para fechar' },
];

/** Quantos leads em cada temperatura, sempre as 4, do frio ao pronto. */
export function leadsByTemperature(leads: readonly Pick<LeadItem, 'temperatura'>[]): LeadCountRow[] {
  return TEMPERATURE_ORDER.map(({ key, label }) => ({
    key,
    label,
    count: leads.filter((l) => l.temperatura === key).length,
  }));
}

/** Altura (ou largura) da barra em %, com mínimo de 3% quando há valor. Zero vira 0%. */
export function barPercent(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(3, Math.round((value / max) * 100));
}

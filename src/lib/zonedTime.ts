// Datas e horas no fuso da empresa (companies.timezone), sem biblioteca externa.
// Funções puras, usadas pela agenda e testadas sem navegador.
// Datas de calendário são textos AAAA-MM-DD; horas são HH:mm.

export const DEFAULT_TIME_ZONE = 'America/Sao_Paulo';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

/** Devolve o fuso se o navegador o reconhece; senão, o fuso padrão (Brasília). */
export function safeTimeZone(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function zonedParts(ms: number, tz: string): Parts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const out: Record<string, number> = {};
  for (const p of fmt.formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  };
}

/** Diferença, em ms, entre o relógio do fuso e o UTC naquele instante. */
function offsetMs(ms: number, tz: string): number {
  const whole = Math.floor(ms / 1000) * 1000;
  const p = zonedParts(whole, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - whole;
}

/** Data de calendário válida? (rejeita 2026-02-30). */
export function isValidDateString(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

/**
 * Converte "data + hora no relógio do fuso" no instante UTC correspondente.
 * Devolve null se a data ou a hora forem inválidas.
 */
export function zonedToUtc(dateStr: string, timeStr: string, tz: string): Date | null {
  if (!isValidDateString(dateStr)) return null;
  const t = TIME_RE.exec(timeStr);
  if (!t) return null;
  const hour = Number(t[1]);
  const minute = Number(t[2]);
  if (hour > 23 || minute > 59) return null;
  const zone = safeTimeZone(tz);
  const d = DATE_RE.exec(dateStr)!;
  const guess = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), hour, minute);
  const off1 = offsetMs(guess, zone);
  let result = guess - off1;
  const off2 = offsetMs(result, zone);
  if (off2 !== off1) result = guess - off2; // virada de horário de verão
  return new Date(result);
}

/** Data de hoje (AAAA-MM-DD) no relógio do fuso. */
export function todayInZone(tz: string, now: Date = new Date()): string {
  const p = zonedParts(now.getTime(), safeTimeZone(tz));
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Soma dias a uma data de calendário. */
export function addDays(dateStr: string, days: number): string {
  const m = DATE_RE.exec(dateStr);
  if (!m) return dateStr;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return d.toISOString().slice(0, 10);
}

/** Segunda-feira da semana da data informada. */
export function startOfWeek(dateStr: string): string {
  const m = DATE_RE.exec(dateStr);
  if (!m) return dateStr;
  const weekday = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay(); // 0 = domingo
  return addDays(dateStr, -((weekday + 6) % 7));
}

/** Janela [início, fim) de `days` dias a partir de `dateStr`, em ISO UTC, no fuso da empresa. */
export function dayRangeUtc(dateStr: string, tz: string, days: number): { from: string; to: string } | null {
  const from = zonedToUtc(dateStr, '00:00', tz);
  const to = zonedToUtc(addDays(dateStr, days), '00:00', tz);
  if (!from || !to) return null;
  return { from: from.toISOString(), to: to.toISOString() };
}

/** Data (AAAA-MM-DD) de um instante ISO no relógio do fuso. */
export function dateInZone(iso: string, tz: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return todayInZone(tz, new Date(ms));
}

/** Hora (HH:mm) de um instante ISO no relógio do fuso. */
export function timeInZone(iso: string, tz: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const p = zonedParts(ms, safeTimeZone(tz));
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

/** 2026-11-28 -> 28/11/2026 */
export function formatDateBr(dateStr: string): string {
  const m = DATE_RE.exec(dateStr);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : dateStr;
}

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

/** 2026-11-28 -> "sábado, 28/11" */
export function formatDayHeading(dateStr: string): string {
  const m = DATE_RE.exec(dateStr);
  if (!m) return dateStr;
  const weekday = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
  return `${WEEKDAYS[weekday]}, ${m[3]}/${m[2]}`;
}

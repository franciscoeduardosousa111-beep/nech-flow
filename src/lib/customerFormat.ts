// Formatação de exibição da ficha de cliente. Funções puras, sem Date para
// datas de calendário (evita deslocar o dia por fuso horário).

/** 5588999991234 -> +55 (88) 99999-1234. Se não reconhecer, devolve o valor original. */
export function formatPhone(value: string | null | undefined): string {
  if (!value) return '';
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    const ddd = digits.slice(2, 4);
    const rest = digits.slice(4);
    const split = rest.length === 9 ? 5 : 4;
    return `+55 (${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
  }
  return digits ? `+${digits}` : value;
}

/** 52998224725 -> 529.982.247-25 */
export function formatCpf(value: string | null | undefined): string {
  if (!value) return '';
  const d = value.replace(/\D/g, '');
  if (d.length !== 11) return value;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** 1985-07-20 -> 20/07/1985 */
export function formatBirthDate(value: string | null | undefined): string {
  if (!value) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
}

/** Data de hoje no fuso do navegador, em AAAA-MM-DD (para o atributo max do input de data). */
export function todayInputValue(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** "vip, retorno 6 meses" -> ['vip', 'retorno 6 meses'] (sem validar: o servidor valida). */
export function parseTagsInput(text: string): string[] {
  return text
    .split(',')
    .map((t) => t.trim().replace(/\s+/g, ' '))
    .filter((t) => t.length > 0);
}

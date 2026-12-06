// Mapa visual de regiões (F4): odontograma, corpo, animal e veículo.
// Funções puras e dados. Sem rede, sem React: o servidor e os testes também usam este arquivo.
// Cada região tem um código estável (ex.: "dente-18") que é o que fica salvo no banco.

import type { MapaRegioes } from '../config/verticals';

export type RegionShape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; rx?: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number };

export interface RegionDef {
  id: string;
  label: string;
  /** Texto curto desenhado dentro da região (ex.: o número do dente). */
  short?: string;
  shape: RegionShape;
}

export interface RegionMapDef {
  kind: Exclude<MapaRegioes, 'nenhum'>;
  title: string;
  caption: string;
  viewBox: string;
  regions: RegionDef[];
}

/** Formato aceito para o código de uma região. Igual ao CHECK da migração 024. */
export const REGION_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** Máximo de regiões por item. Igual ao CHECK da migração 024. */
export const MAX_REGIONS_PER_ITEM = 40;

// ---------------------------------------------------------------------------
// Odontograma (numeração FDI, dentes permanentes)
// ---------------------------------------------------------------------------

function buildDental(): RegionDef[] {
  const toothW = 34;
  const toothH = 42;
  const step = 38;
  const startX = 20;
  const midGap = 12;
  const upperY = 34;
  const lowerY = 104;

  const upper = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const lower = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

  const regions: RegionDef[] = [];
  const place = (numbers: number[], y: number) => {
    numbers.forEach((n, i) => {
      const x = startX + i * step + (i >= 8 ? midGap : 0);
      regions.push({
        id: `dente-${n}`,
        label: `Dente ${n}`,
        short: String(n),
        shape: { kind: 'rect', x, y, w: toothW, h: toothH, rx: 10 },
      });
    });
  };
  place(upper, upperY);
  place(lower, lowerY);
  return regions;
}

// ---------------------------------------------------------------------------
// Corpo humano (vista de frente). Direita/esquerda são da própria pessoa.
// ---------------------------------------------------------------------------

const CORPO: RegionDef[] = [
  { id: 'corpo-cabeca', label: 'Cabeça', shape: { kind: 'ellipse', cx: 100, cy: 38, rx: 28, ry: 32 } },
  { id: 'corpo-pescoco', label: 'Pescoço', shape: { kind: 'rect', x: 88, y: 72, w: 24, h: 14, rx: 6 } },
  { id: 'corpo-torax', label: 'Tórax', shape: { kind: 'rect', x: 62, y: 90, w: 76, h: 56, rx: 10 } },
  { id: 'corpo-abdome', label: 'Abdome', shape: { kind: 'rect', x: 66, y: 150, w: 68, h: 48, rx: 8 } },
  { id: 'corpo-quadril', label: 'Quadril', shape: { kind: 'rect', x: 62, y: 202, w: 76, h: 34, rx: 10 } },
  { id: 'corpo-braco-direito', label: 'Braço direito', shape: { kind: 'rect', x: 30, y: 92, w: 26, h: 100, rx: 12 } },
  { id: 'corpo-braco-esquerdo', label: 'Braço esquerdo', shape: { kind: 'rect', x: 144, y: 92, w: 26, h: 100, rx: 12 } },
  { id: 'corpo-mao-direita', label: 'Mão direita', shape: { kind: 'ellipse', cx: 43, cy: 210, rx: 13, ry: 16 } },
  { id: 'corpo-mao-esquerda', label: 'Mão esquerda', shape: { kind: 'ellipse', cx: 157, cy: 210, rx: 13, ry: 16 } },
  { id: 'corpo-coxa-direita', label: 'Coxa direita', shape: { kind: 'rect', x: 64, y: 240, w: 34, h: 76, rx: 12 } },
  { id: 'corpo-coxa-esquerda', label: 'Coxa esquerda', shape: { kind: 'rect', x: 102, y: 240, w: 34, h: 76, rx: 12 } },
  { id: 'corpo-perna-direita', label: 'Perna direita', shape: { kind: 'rect', x: 66, y: 320, w: 30, h: 66, rx: 10 } },
  { id: 'corpo-perna-esquerda', label: 'Perna esquerda', shape: { kind: 'rect', x: 104, y: 320, w: 30, h: 66, rx: 10 } },
  { id: 'corpo-pe-direito', label: 'Pé direito', shape: { kind: 'ellipse', cx: 80, cy: 400, rx: 18, ry: 10 } },
  { id: 'corpo-pe-esquerdo', label: 'Pé esquerdo', shape: { kind: 'ellipse', cx: 120, cy: 400, rx: 18, ry: 10 } },
];

// ---------------------------------------------------------------------------
// Animal (vista lateral, cabeça à direita)
// ---------------------------------------------------------------------------

const ANIMAL: RegionDef[] = [
  { id: 'animal-cabeca', label: 'Cabeça', shape: { kind: 'ellipse', cx: 262, cy: 72, rx: 32, ry: 28 } },
  { id: 'animal-orelha', label: 'Orelha', shape: { kind: 'ellipse', cx: 250, cy: 40, rx: 10, ry: 16 } },
  { id: 'animal-focinho', label: 'Focinho', shape: { kind: 'ellipse', cx: 296, cy: 84, rx: 18, ry: 12 } },
  { id: 'animal-pescoco', label: 'Pescoço', shape: { kind: 'rect', x: 216, y: 66, w: 32, h: 42, rx: 10 } },
  { id: 'animal-torax', label: 'Tórax', shape: { kind: 'rect', x: 146, y: 82, w: 74, h: 70, rx: 16 } },
  { id: 'animal-abdome', label: 'Abdome', shape: { kind: 'rect', x: 78, y: 86, w: 70, h: 62, rx: 16 } },
  { id: 'animal-quadril', label: 'Quadril', shape: { kind: 'ellipse', cx: 60, cy: 104, rx: 32, ry: 36 } },
  { id: 'animal-cauda', label: 'Cauda', shape: { kind: 'ellipse', cx: 22, cy: 74, rx: 9, ry: 26 } },
  { id: 'animal-membro-anterior', label: 'Membro anterior', shape: { kind: 'rect', x: 186, y: 154, w: 24, h: 58, rx: 8 } },
  { id: 'animal-membro-posterior', label: 'Membro posterior', shape: { kind: 'rect', x: 50, y: 142, w: 24, h: 70, rx: 8 } },
];

// ---------------------------------------------------------------------------
// Veículo (vista de cima, frente para cima)
// ---------------------------------------------------------------------------

const VEICULO: RegionDef[] = [
  { id: 'veiculo-frente', label: 'Para-choque dianteiro', shape: { kind: 'rect', x: 50, y: 10, w: 100, h: 24, rx: 10 } },
  { id: 'veiculo-capo', label: 'Capô', shape: { kind: 'rect', x: 52, y: 38, w: 96, h: 80, rx: 12 } },
  { id: 'veiculo-parabrisa', label: 'Para-brisa', shape: { kind: 'rect', x: 58, y: 122, w: 84, h: 34, rx: 6 } },
  { id: 'veiculo-teto', label: 'Teto', shape: { kind: 'rect', x: 58, y: 160, w: 84, h: 80, rx: 6 } },
  { id: 'veiculo-vidro-traseiro', label: 'Vidro traseiro', shape: { kind: 'rect', x: 58, y: 244, w: 84, h: 30, rx: 6 } },
  { id: 'veiculo-porta-malas', label: 'Porta-malas', shape: { kind: 'rect', x: 52, y: 278, w: 96, h: 56, rx: 12 } },
  { id: 'veiculo-traseira', label: 'Para-choque traseiro', shape: { kind: 'rect', x: 50, y: 338, w: 100, h: 24, rx: 10 } },
  { id: 'veiculo-lateral-esquerda', label: 'Lateral esquerda', shape: { kind: 'rect', x: 26, y: 120, w: 22, h: 160, rx: 8 } },
  { id: 'veiculo-lateral-direita', label: 'Lateral direita', shape: { kind: 'rect', x: 152, y: 120, w: 22, h: 160, rx: 8 } },
  { id: 'veiculo-roda-diant-esq', label: 'Roda dianteira esquerda', shape: { kind: 'rect', x: 4, y: 56, w: 18, h: 50, rx: 6 } },
  { id: 'veiculo-roda-diant-dir', label: 'Roda dianteira direita', shape: { kind: 'rect', x: 178, y: 56, w: 18, h: 50, rx: 6 } },
  { id: 'veiculo-roda-tras-esq', label: 'Roda traseira esquerda', shape: { kind: 'rect', x: 4, y: 290, w: 18, h: 50, rx: 6 } },
  { id: 'veiculo-roda-tras-dir', label: 'Roda traseira direita', shape: { kind: 'rect', x: 178, y: 290, w: 18, h: 50, rx: 6 } },
];

// ---------------------------------------------------------------------------
// Odontograma completo (7b): faces do dente, dentes de leite e regiões da boca.
// Os 32 dentes permanentes continuam sendo as regiões do mapa "dental" (testes antigos).
// O resto abaixo é aceito como código válido, mas não entra na lista de regiões do mapa.
// Todos os códigos seguem o formato do banco (REGION_ID_PATTERN) e o limite de 40 por item.
// ---------------------------------------------------------------------------

export type DentalFaceKey = 'M' | 'O/I' | 'D' | 'V' | 'L/P';

export interface DentalFaceDef {
  key: DentalFaceKey;
  /** Final do código da região (ex.: "oi" em "dente-16-oi"). */
  code: string;
  name: string;
}

export const DENTAL_FACES: readonly DentalFaceDef[] = [
  { key: 'M', code: 'm', name: 'Mesial' },
  { key: 'O/I', code: 'oi', name: 'Oclusal / Incisal' },
  { key: 'D', code: 'd', name: 'Distal' },
  { key: 'V', code: 'v', name: 'Vestibular' },
  { key: 'L/P', code: 'lp', name: 'Lingual / Palatina' },
];

export interface DentalGroupDef {
  id: string;
  label: string;
}

/** Regiões da boca que não são um dente só. */
export const DENTAL_GROUPS: readonly DentalGroupDef[] = [
  { id: 'regiao-maxila', label: 'Maxila' },
  { id: 'regiao-mandibula', label: 'Mandíbula' },
  { id: 'regiao-face', label: 'Face' },
  { id: 'regiao-arcada-superior', label: 'Arcada superior' },
  { id: 'regiao-arcada-inferior', label: 'Arcada inferior' },
  { id: 'regiao-arcadas', label: 'Arcadas' },
];

/** Fileiras do odontograma, da esquerda para a direita na tela (direito do paciente à esquerda). */
export function dentalRows(deciduous: boolean): number[][] {
  return deciduous
    ? [
        [55, 54, 53, 52, 51, 61, 62, 63, 64, 65],
        [85, 84, 83, 82, 81, 71, 72, 73, 74, 75],
      ]
    : [
        [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
        [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
      ];
}

/** Os 20 dentes de leite (numeração FDI 51 a 85). */
export const DECIDUOUS_TEETH: readonly number[] = dentalRows(true).flat();

/** Formato do dente, para escolher o desenho. */
export type ToothKind = 'incisor' | 'canine' | 'premolar' | 'molar';

export function toothKind(tooth: number): ToothKind {
  const digit = tooth % 10;
  if (tooth >= 50) {
    // Dentes de leite: 4 e 5 são molares, 3 é canino, 1 e 2 são incisivos.
    if (digit >= 4) return 'molar';
    return digit === 3 ? 'canine' : 'incisor';
  }
  if (digit >= 6) return 'molar';
  if (digit >= 4) return 'premolar';
  return digit === 3 ? 'canine' : 'incisor';
}

export function toothRegionId(tooth: number): string {
  return `dente-${tooth}`;
}

export function toothFaceRegionId(tooth: number, face: DentalFaceKey): string {
  const def = DENTAL_FACES.find((f) => f.key === face);
  return `dente-${tooth}-${def ? def.code : face}`;
}

/** Códigos de todas as faces de um dente. */
export function toothFaceIds(tooth: number): string[] {
  return DENTAL_FACES.map((f) => `dente-${tooth}-${f.code}`);
}

const TOOTH_ID_RE = /^dente-(\d{2})(?:-(m|oi|d|v|lp))?$/;

/** Lê um código de dente: o número, e a face (ou null se for o dente inteiro). */
export function parseToothRegion(id: string): { tooth: number; face: DentalFaceDef | null } | null {
  const m = TOOTH_ID_RE.exec(id);
  if (!m) return null;
  const face = m[2] ? DENTAL_FACES.find((f) => f.code === m[2]) ?? null : null;
  return { tooth: Number(m[1]), face };
}

/** true se o dente tem o dente inteiro ou qualquer face marcada. */
export function isToothMarked(selected: readonly string[], tooth: number): boolean {
  return selected.some((id) => {
    const r = parseToothRegion(id);
    return r !== null && r.tooth === tooth;
  });
}

/** Dente inteiro: ao marcar, tira as faces soltas do mesmo dente (não deixa a mesma coisa duas vezes). */
export function toggleWholeTooth(selected: readonly string[], tooth: number): string[] {
  const whole = toothRegionId(tooth);
  if (selected.includes(whole)) return selected.filter((id) => id !== whole);
  const faces = new Set(toothFaceIds(tooth));
  return [...selected.filter((id) => !faces.has(id)), whole];
}

/** Uma face: ao marcar, se o dente inteiro estava marcado ele sai (a escolha passa a ser só a face). */
export function toggleToothFace(selected: readonly string[], tooth: number, face: DentalFaceKey): string[] {
  const id = toothFaceRegionId(tooth, face);
  if (selected.includes(id)) return selected.filter((s) => s !== id);
  const whole = toothRegionId(tooth);
  return [...selected.filter((s) => s !== whole), id];
}

function dentalExtraRegions(): Array<{ id: string; label: string }> {
  const out: Array<{ id: string; label: string }> = [];
  const permanent = dentalRows(false).flat();
  for (const tooth of [...permanent, ...DECIDUOUS_TEETH]) {
    if (tooth >= 50) out.push({ id: toothRegionId(tooth), label: `Dente ${tooth}` });
    for (const face of DENTAL_FACES) {
      out.push({ id: `dente-${tooth}-${face.code}`, label: `Dente ${tooth} (${face.key})` });
    }
  }
  for (const g of DENTAL_GROUPS) out.push({ id: g.id, label: g.label });
  return out;
}

const MAPS: Record<Exclude<MapaRegioes, 'nenhum'>, RegionMapDef> = {
  dental: {
    kind: 'dental',
    title: 'Odontograma',
    caption: 'Numeração FDI. Clique num dente para marcar o dente inteiro ou só algumas faces.',
    viewBox: '0 0 640 180',
    regions: buildDental(),
  },
  corpo: {
    kind: 'corpo',
    title: 'Mapa do corpo',
    caption: 'Vista de frente. Direita e esquerda são as da própria pessoa.',
    viewBox: '0 0 200 420',
    regions: CORPO,
  },
  animal: {
    kind: 'animal',
    title: 'Mapa do animal',
    caption: 'Vista lateral, com a cabeça para a direita.',
    viewBox: '0 0 320 230',
    regions: ANIMAL,
  },
  veiculo: {
    kind: 'veiculo',
    title: 'Mapa do veículo',
    caption: 'Vista de cima, com a frente para cima.',
    viewBox: '0 0 200 366',
    regions: VEICULO,
  },
};

/** O mapa da vertical, ou null quando a vertical não usa mapa ('nenhum'). */
export function getRegionMap(kind: MapaRegioes): RegionMapDef | null {
  return kind === 'nenhum' ? null : MAPS[kind];
}

const ALL_REGIONS: RegionDef[] = Object.values(MAPS).flatMap((m) => m.regions);
const LABEL_BY_ID = new Map<string, string>([
  ...ALL_REGIONS.map((r): [string, string] => [r.id, r.label]),
  ...dentalExtraRegions().map((r): [string, string] => [r.id, r.label]),
]);

/** true se o código existe em algum dos mapas. */
export function isKnownRegionId(id: unknown): id is string {
  return typeof id === 'string' && LABEL_BY_ID.has(id);
}

/** Nome de uma região a partir do código, em qualquer mapa. Código desconhecido volta como veio. */
export function regionLabel(id: string): string {
  return LABEL_BY_ID.get(id) ?? id;
}

/**
 * Confere a lista de regiões que chega do navegador.
 * Vazia ou ausente = nenhuma região. Recusa código desconhecido, lista grande e valor que não é texto.
 * Tira repetidos mantendo a ordem.
 */
export function normalizeRegionIds(
  raw: unknown
): { ok: true; value: string[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) return { ok: false, error: 'regioes deve ser uma lista' };
  if (raw.length > MAX_REGIONS_PER_ITEM) {
    return { ok: false, error: `regioes: no maximo ${MAX_REGIONS_PER_ITEM}` };
  }
  const seen = new Set<string>();
  const value: string[] = [];
  for (const id of raw) {
    if (typeof id !== 'string' || !REGION_ID_PATTERN.test(id) || !isKnownRegionId(id)) {
      return { ok: false, error: 'regiao desconhecida' };
    }
    if (!seen.has(id)) {
      seen.add(id);
      value.push(id);
    }
  }
  return { ok: true, value };
}

/** Liga ou desliga uma região na seleção. Não altera a lista recebida. */
export function toggleRegion(selected: readonly string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
}

/**
 * Texto para mostrar na tela. Dentes inteiros viram "Dentes 11, 12"; faces viram "Dente 16 (O/I, M)";
 * o resto, os nomes separados por vírgula.
 */
export function describeRegions(ids: readonly string[]): string {
  if (ids.length === 0) return '';
  const teeth: string[] = [];
  const faces = new Map<number, string[]>();
  const others: string[] = [];
  for (const id of ids) {
    const parsed = parseToothRegion(id);
    if (!parsed) {
      others.push(regionLabel(id));
    } else if (parsed.face === null) {
      teeth.push(String(parsed.tooth));
    } else {
      const list = faces.get(parsed.tooth) ?? [];
      list.push(parsed.face.key);
      faces.set(parsed.tooth, list);
    }
  }
  const parts: string[] = [];
  if (teeth.length === 1) parts.push(`Dente ${teeth[0]}`);
  else if (teeth.length > 1) parts.push(`Dentes ${teeth.join(', ')}`);
  for (const [tooth, keys] of faces) parts.push(`Dente ${tooth} (${keys.join(', ')})`);
  return [...parts, ...others].join(', ');
}

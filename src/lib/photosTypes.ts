export type PhotoKind = 'before' | 'after';

export type CustomerPhoto = {
  id: string;
  company_id: string;
  customer_id: string;
  kind: PhotoKind;
  session_label: string | null;
  caption: string | null;
  taken_at: string; // AAAA-MM-DD
  content_type: string;
  size_bytes: number;
  created_at: string;
  url: string | null;
};

export const PHOTO_KIND_LABELS: Record<PhotoKind, string> = {
  before: 'Antes',
  after: 'Depois',
};

export type PhotoGroup = {
  key: string;
  label: string;
  before: CustomerPhoto[];
  after: CustomerPhoto[];
};

const NO_LABEL = 'Sem grupo';

// Junta as fotos pelo nome do grupo (ex.: "Limpeza de pele"), lado a lado antes/depois.
// Grupos ordenados pela foto mais recente; dentro de cada coluna, da mais antiga para a mais nova.
export function groupPhotos(photos: CustomerPhoto[]): PhotoGroup[] {
  const map = new Map<string, PhotoGroup>();
  for (const p of photos) {
    const label = p.session_label?.trim() || NO_LABEL;
    const key = label.toLowerCase();
    let g = map.get(key);
    if (!g) {
      g = { key, label, before: [], after: [] };
      map.set(key, g);
    }
    (p.kind === 'before' ? g.before : g.after).push(p);
  }
  const byDate = (a: CustomerPhoto, b: CustomerPhoto) =>
    a.taken_at.localeCompare(b.taken_at) || a.created_at.localeCompare(b.created_at);
  const latest = (g: PhotoGroup) =>
    [...g.before, ...g.after].reduce((m, p) => (p.taken_at > m ? p.taken_at : m), '');
  const groups = [...map.values()];
  for (const g of groups) { g.before.sort(byDate); g.after.sort(byDate); }
  groups.sort((a, b) => latest(b).localeCompare(latest(a)) || a.label.localeCompare(b.label));
  return groups;
}

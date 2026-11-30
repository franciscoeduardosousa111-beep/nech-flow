export const PHOTO_KINDS = ['before', 'after'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type PhotoMime = (typeof PHOTO_MIME_TYPES)[number];

const EXT: Record<PhotoMime, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type PhotoMeta = {
  kind: PhotoKind;
  session_label: string | null;
  caption: string | null;
  taken_at: string | null;
};

function isStr(v: unknown): v is string {
  return typeof v === 'string';
}

function validDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Lê o tipo REAL do arquivo pelos primeiros bytes (não confia no que o navegador diz).
export function detectImageType(buf: Buffer): PhotoMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return 'image/png';
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) return 'image/webp';
  return null;
}

export function buildPhotoPath(companyId: string, customerId: string, photoId: string, mime: PhotoMime): string {
  if (!UUID_RE.test(companyId) || !UUID_RE.test(customerId) || !UUID_RE.test(photoId)) {
    throw new Error('ids invalidos para caminho de foto');
  }
  return `${companyId}/${customerId}/${photoId}.${EXT[mime]}`;
}

function cleanLabel(v: unknown): { ok: true; value: string | null } | { ok: false } {
  if (v == null) return { ok: true, value: null };
  if (!isStr(v)) return { ok: false };
  const t = v.trim();
  if (t.length === 0) return { ok: true, value: null };
  if (t.length > 80) return { ok: false };
  return { ok: true, value: t };
}

function cleanCaption(v: unknown): { ok: true; value: string | null } | { ok: false } {
  if (v == null) return { ok: true, value: null };
  if (!isStr(v)) return { ok: false };
  const t = v.trim();
  if (t.length === 0) return { ok: true, value: null };
  if (t.length > 200) return { ok: false };
  return { ok: true, value: t };
}

// Dados da foto enviados pela URL (a foto em si vai no corpo da requisição).
export function validatePhotoMeta(
  query: unknown,
): { ok: true; value: PhotoMeta } | { ok: false; error: string } {
  const q = (query && typeof query === 'object' ? query : {}) as Record<string, unknown>;
  if (!PHOTO_KINDS.includes(q.kind as PhotoKind)) return { ok: false, error: 'tipo invalido (before ou after)' };
  const label = cleanLabel(q.session_label);
  if (!label.ok) return { ok: false, error: 'grupo 1-80' };
  const caption = cleanCaption(q.caption);
  if (!caption.ok) return { ok: false, error: 'legenda <=200' };
  let taken_at: string | null = null;
  if (q.taken_at != null && q.taken_at !== '') {
    if (!isStr(q.taken_at) || !validDate(q.taken_at)) return { ok: false, error: 'data invalida' };
    taken_at = q.taken_at;
  }
  return { ok: true, value: { kind: q.kind as PhotoKind, session_label: label.value, caption: caption.value, taken_at } };
}

export type PhotoPatch = Partial<PhotoMeta>;

export function validatePhotoUpdate(
  body: unknown,
): { ok: true; value: PhotoPatch } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'corpo invalido' };
  const b = body as Record<string, unknown>;
  const value: PhotoPatch = {};
  if ('kind' in b) {
    if (!PHOTO_KINDS.includes(b.kind as PhotoKind)) return { ok: false, error: 'tipo invalido' };
    value.kind = b.kind as PhotoKind;
  }
  if ('session_label' in b) {
    const l = cleanLabel(b.session_label);
    if (!l.ok) return { ok: false, error: 'grupo 1-80' };
    value.session_label = l.value;
  }
  if ('caption' in b) {
    const c = cleanCaption(b.caption);
    if (!c.ok) return { ok: false, error: 'legenda <=200' };
    value.caption = c.value;
  }
  if ('taken_at' in b) {
    if (!isStr(b.taken_at) || !validDate(b.taken_at)) return { ok: false, error: 'data invalida' };
    value.taken_at = b.taken_at;
  }
  if (Object.keys(value).length === 0) return { ok: false, error: 'nada para alterar' };
  return { ok: true, value };
}

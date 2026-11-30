import type { CustomerPhoto, PhotoKind } from './photosTypes';

async function fail(res: Response): Promise<never> {
  const body = await res.json().catch(() => ({}));
  throw new Error((body as any)?.error ?? `HTTP ${res.status}`);
}

export const photosApi = {
  list: async (t: string, c: string, customerId: string): Promise<CustomerPhoto[]> => {
    const res = await fetch(`/api/companies/${c}/customers/${customerId}/photos`, {
      headers: { Authorization: `Bearer ${t}` },
    });
    if (!res.ok) return fail(res);
    return ((await res.json()) as { photos: CustomerPhoto[] }).photos;
  },

  upload: async (
    t: string, c: string, customerId: string,
    file: File,
    meta: { kind: PhotoKind; session_label: string; caption: string; taken_at: string },
  ): Promise<void> => {
    const qs = new URLSearchParams({ kind: meta.kind });
    if (meta.session_label.trim()) qs.set('session_label', meta.session_label.trim());
    if (meta.caption.trim()) qs.set('caption', meta.caption.trim());
    if (meta.taken_at) qs.set('taken_at', meta.taken_at);
    const res = await fetch(`/api/companies/${c}/customers/${customerId}/photos?${qs.toString()}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${t}`, 'Content-Type': file.type },
      body: file,
    });
    if (!res.ok) return fail(res);
  },

  update: async (
    t: string, c: string, id: string,
    patch: Partial<{ kind: PhotoKind; session_label: string | null; caption: string | null; taken_at: string }>,
  ): Promise<void> => {
    const res = await fetch(`/api/companies/${c}/photos/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return fail(res);
  },

  remove: async (t: string, c: string, id: string): Promise<void> => {
    const res = await fetch(`/api/companies/${c}/photos/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${t}` },
    });
    if (!res.ok) return fail(res);
  },
};

import { randomUUID } from 'node:crypto';
import { assertCompanyScope, TenantAccessError } from './tenantRepository';
import { getSupabaseUserClient } from './supabaseClient';
import { buildPhotoPath, detectImageType, PHOTO_MAX_BYTES, type PhotoMeta, type PhotoPatch } from './photos';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Actor = any;

const BUCKET = 'customer-photos';
const SIGNED_URL_SECONDS = 3600;
const ROLES: Array<'company_admin' | 'company_agent'> = ['company_admin', 'company_agent'];

export async function listPhotosForCustomer(actor: Actor, token: string, companyId: string, customerId: string) {
  assertCompanyScope(actor, companyId, ROLES);
  const db = getSupabaseUserClient(token);
  const { data, error } = await db
    .from('customer_photos')
    .select('*')
    .eq('company_id', companyId)
    .eq('customer_id', customerId)
    .order('taken_at', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const { data: signed, error: signErr } = await db.storage
    .from(BUCKET)
    .createSignedUrls(rows.map(r => r.storage_path as string), SIGNED_URL_SECONDS);
  if (signErr) throw signErr;
  const urlByPath = new Map<string, string | null>();
  for (const s of signed ?? []) urlByPath.set(s.path ?? '', s.signedUrl ?? null);

  return rows.map(r => ({ ...r, url: urlByPath.get(r.storage_path as string) ?? null }));
}

export async function createPhoto(
  actor: Actor,
  token: string,
  companyId: string,
  customerId: string,
  file: Buffer,
  meta: PhotoMeta,
) {
  assertCompanyScope(actor, companyId, ROLES);
  if (!Buffer.isBuffer(file) || file.length === 0) {
    throw new TenantAccessError(400, 'PHOTO_EMPTY', 'Envie uma imagem.');
  }
  if (file.length > PHOTO_MAX_BYTES) {
    throw new TenantAccessError(413, 'PHOTO_TOO_LARGE', 'A foto passa de 5 MB.');
  }
  const mime = detectImageType(file);
  if (!mime) {
    throw new TenantAccessError(415, 'PHOTO_TYPE', 'Use uma imagem JPG, PNG ou WebP.');
  }

  const db = getSupabaseUserClient(token);

  // Cliente precisa existir nesta empresa e não pode estar anonimizado (LGPD).
  const { data: contact, error: contactErr } = await db
    .from('contacts')
    .select('id, metadata')
    .eq('company_id', companyId)
    .eq('id', customerId)
    .maybeSingle();
  if (contactErr) throw contactErr;
  if (!contact) throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cliente não encontrado.');
  if ((contact.metadata as any)?.anonymized === true || (contact.metadata as any)?.anonymized === 'true') {
    throw new TenantAccessError(409, 'CUSTOMER_ANONYMIZED', 'Cliente anonimizado não recebe fotos.');
  }

  const photoId = randomUUID();
  const path = buildPhotoPath(companyId, customerId, photoId, mime);

  const { error: upErr } = await db.storage.from(BUCKET).upload(path, file, { contentType: mime, upsert: false });
  if (upErr) throw upErr;

  const row: Record<string, unknown> = {
    id: photoId,
    company_id: companyId,
    customer_id: customerId,
    kind: meta.kind,
    session_label: meta.session_label,
    caption: meta.caption,
    storage_path: path,
    content_type: mime,
    size_bytes: file.length,
  };
  if (meta.taken_at) row.taken_at = meta.taken_at;

  const { data, error } = await db.from('customer_photos').insert(row).select('*').single();
  if (error) {
    // Não deixa arquivo órfão no Storage se o registro falhar.
    await db.storage.from(BUCKET).remove([path]);
    throw error;
  }
  return data;
}

export async function updatePhoto(
  actor: Actor,
  token: string,
  companyId: string,
  photoId: string,
  patch: PhotoPatch,
) {
  assertCompanyScope(actor, companyId, ROLES);
  const db = getSupabaseUserClient(token);
  const { data, error } = await db
    .from('customer_photos')
    .update(patch)
    .eq('company_id', companyId)
    .eq('id', photoId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new TenantAccessError(404, 'PHOTO_NOT_FOUND', 'Foto não encontrada.');
  return data;
}

export async function deletePhoto(actor: Actor, token: string, companyId: string, photoId: string) {
  assertCompanyScope(actor, companyId, ROLES);
  const db = getSupabaseUserClient(token);
  const { data: row, error: findErr } = await db
    .from('customer_photos')
    .select('id, storage_path')
    .eq('company_id', companyId)
    .eq('id', photoId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!row) throw new TenantAccessError(404, 'PHOTO_NOT_FOUND', 'Foto não encontrada.');

  const { error: delErr } = await db
    .from('customer_photos')
    .delete()
    .eq('company_id', companyId)
    .eq('id', photoId);
  if (delErr) throw delErr;

  const { error: rmErr } = await db.storage.from(BUCKET).remove([row.storage_path as string]);
  if (rmErr) throw rmErr;
}

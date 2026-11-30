import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPhotoPath, detectImageType, validatePhotoMeta, validatePhotoUpdate, PHOTO_MAX_BYTES,
} from '../server/photos.js';
import { groupPhotos, type CustomerPhoto } from '../src/lib/photosTypes.js';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const C = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const U = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const P = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('detectImageType (lê os bytes, não o que o navegador diz)', () => {
  it('reconhece JPEG, PNG e WebP', () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('image/jpeg');
    expect(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png');
    expect(detectImageType(Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP')]))).toBe('image/webp');
  });
  it('recusa HTML, SVG, texto e vazio', () => {
    expect(detectImageType(Buffer.from('<html><script>alert(1)</script>'))).toBeNull();
    expect(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe('buildPhotoPath', () => {
  it('começa com company_id e depois customer_id', () => {
    expect(buildPhotoPath(C, U, P, 'image/jpeg')).toBe(`${C}/${U}/${P}.jpg`);
  });
  it('recusa ids que não são UUID (evita ../)', () => {
    expect(() => buildPhotoPath('../x', U, P, 'image/png')).toThrow();
    expect(() => buildPhotoPath(C, `${U}/../..`, P, 'image/png')).toThrow();
  });
  it('limite é 5 MB', () => { expect(PHOTO_MAX_BYTES).toBe(5 * 1024 * 1024); });
});

describe('validatePhotoMeta', () => {
  it('aceita antes e depois', () => {
    expect(validatePhotoMeta({ kind: 'before' }).ok).toBe(true);
    expect(validatePhotoMeta({ kind: 'after', session_label: ' Limpeza ', taken_at: '2026-11-30' }).ok).toBe(true);
  });
  it('recusa tipo, data e textos inválidos', () => {
    expect(validatePhotoMeta({ kind: 'durante' }).ok).toBe(false);
    expect(validatePhotoMeta({}).ok).toBe(false);
    expect(validatePhotoMeta({ kind: 'before', taken_at: '2026-02-31' }).ok).toBe(false);
    expect(validatePhotoMeta({ kind: 'before', session_label: 'x'.repeat(81) }).ok).toBe(false);
    expect(validatePhotoMeta({ kind: 'before', caption: 'x'.repeat(201) }).ok).toBe(false);
  });
  it('grupo vazio vira nulo', () => {
    const r = validatePhotoMeta({ kind: 'before', session_label: '   ' });
    expect(r.ok && r.value.session_label).toBeNull();
  });
});

describe('validatePhotoUpdate', () => {
  it('aceita campos permitidos', () => {
    expect(validatePhotoUpdate({ kind: 'after' }).ok).toBe(true);
    expect(validatePhotoUpdate({ caption: null }).ok).toBe(true);
  });
  it('recusa patch vazio e campos fixos ignorados', () => {
    expect(validatePhotoUpdate({}).ok).toBe(false);
    expect(validatePhotoUpdate({ storage_path: 'x/y' }).ok).toBe(false);
    expect(validatePhotoUpdate({ company_id: C }).ok).toBe(false);
  });
});

describe('groupPhotos', () => {
  const mk = (id: string, kind: 'before' | 'after', label: string | null, d: string): CustomerPhoto => ({
    id, company_id: C, customer_id: U, kind, session_label: label, caption: null, taken_at: d,
    content_type: 'image/jpeg', size_bytes: 1, created_at: `${d}T10:00:00Z`, url: 'u',
  });
  it('junta antes e depois pelo mesmo grupo, sem diferenciar maiúsculas', () => {
    const g = groupPhotos([mk('1', 'before', 'Peeling', '2026-10-01'), mk('2', 'after', 'peeling', '2026-10-15')]);
    expect(g).toHaveLength(1);
    expect(g[0].before).toHaveLength(1);
    expect(g[0].after).toHaveLength(1);
  });
  it('fotos sem grupo ficam em "Sem grupo" e o grupo mais recente vem primeiro', () => {
    const g = groupPhotos([mk('1', 'before', null, '2026-01-01'), mk('2', 'before', 'Novo', '2026-11-01')]);
    expect(g.map(x => x.label)).toEqual(['Novo', 'Sem grupo']);
  });
});

describe('segurança da galeria', () => {
  it('migration 027: bucket privado, políticas por empresa e sem acesso anon', () => {
    const sql = read('supabase/migrations/027_customer_photos.sql');
    expect(sql).toMatch(/'customer-photos', 'customer-photos', false/);
    expect(sql).toContain('FORCE ROW LEVEL SECURITY');
    expect(sql).toContain('storage.foldername(name))[1]');
    expect(sql).toContain('REVOKE ALL ON public.customer_photos FROM anon');
    for (const p of ['customer_photos_obj_select', 'customer_photos_obj_insert', 'customer_photos_obj_delete']) {
      expect(sql).toContain(p);
    }
    expect(sql).not.toMatch(/ROLLBACK\s*;/i);
  });
  it('repositório filtra por company_id, valida o arquivo e não usa VITE_', () => {
    const repo = read('server/photosRepository.ts');
    expect((repo.match(/\.eq\('company_id', companyId\)/g) || []).length).toBeGreaterThanOrEqual(5);
    expect(repo).not.toContain('VITE_');
    expect(repo).toContain('detectImageType');
    expect(repo).toContain('buildPhotoPath');
    expect(repo).toContain('anonymized');
  });
  it('rotas: guarda, autenticação e limitador nas escritas', () => {
    const server = read('server.ts');
    const routes: Array<[string, boolean]> = [
      ["app.get('/api/companies/:companyId/customers/:customerId/photos',", false],
      ["app.post('/api/companies/:companyId/customers/:customerId/photos',", true],
      ["app.patch('/api/companies/:companyId/photos/:photoId',", true],
      ["app.delete('/api/companies/:companyId/photos/:photoId',", true],
    ];
    for (const [prefix, limited] of routes) {
      const i = server.indexOf(prefix);
      expect(i).toBeGreaterThan(0);
      const line = server.slice(i, server.indexOf('\n', i));
      expect(line).toContain('sameOriginTestGuard');
      expect(line).toContain('requireAuth');
      expect(line.includes('configRateLimiter')).toBe(limited);
    }
    const post = server.slice(server.indexOf("app.post('/api/companies/:companyId/customers/:customerId/photos',"));
    const line = post.slice(0, post.indexOf('\n'));
    expect(line.indexOf('requireAuth')).toBeLessThan(line.indexOf('express.raw'));
  });
  it('nada automático nos arquivos novos', () => {
    for (const f of ['src/components/customers/CustomerPhotos.tsx', 'src/lib/photosApi.ts']) {
      const src = read(f);
      expect(src).not.toContain('setInterval');
      expect(src).not.toContain('wa.me');
    }
  });
});

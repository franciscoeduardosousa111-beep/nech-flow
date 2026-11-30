import { useEffect, useMemo, useRef, useState } from 'react';
import { photosApi } from '../../lib/photosApi';
import { shrinkImage } from '../../lib/imageResize';
import { groupPhotos, PHOTO_KIND_LABELS, type CustomerPhoto, type PhotoKind } from '../../lib/photosTypes';

type Props = {
  authToken: string;
  companyId: string;
  customerId: string;
  readOnly?: boolean;
};

const today = () => new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD no fuso local

export function CustomerPhotos({ authToken, companyId, customerId, readOnly }: Props) {
  const [photos, setPhotos] = useState<CustomerPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<PhotoKind>('before');
  const [label, setLabel] = useState('');
  const [caption, setCaption] = useState('');
  const [takenAt, setTakenAt] = useState(today());
  const [zoom, setZoom] = useState<CustomerPhoto | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setErr(null);
    try { setPhotos(await photosApi.list(authToken, companyId, customerId)); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao carregar as fotos'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [authToken, companyId, customerId]);

  const groups = useMemo(() => groupPhotos(photos), [photos]);
  const labels = useMemo(
    () => [...new Set(photos.map(p => p.session_label?.trim()).filter((x): x is string => Boolean(x)))],
    [photos],
  );

  const send = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true); setErr(null);
    try {
      for (const original of Array.from(files)) {
        const file = await shrinkImage(original);
        await photosApi.upload(authToken, companyId, customerId, file, {
          kind, session_label: label, caption, taken_at: takenAt,
        });
      }
      setCaption('');
      await load();
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao enviar a foto');
      await load();
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const remove = async (p: CustomerPhoto) => {
    if (!window.confirm('Excluir esta foto? Não dá para desfazer.')) return;
    try { await photosApi.remove(authToken, companyId, p.id); setZoom(null); await load(); }
    catch (e: any) { setErr(e?.message ?? 'Falha ao excluir'); }
  };

  const flip = async (p: CustomerPhoto) => {
    try {
      await photosApi.update(authToken, companyId, p.id, { kind: p.kind === 'before' ? 'after' : 'before' });
      setZoom(null);
      await load();
    } catch (e: any) { setErr(e?.message ?? 'Falha ao mudar'); }
  };

  const renderThumb = (p: CustomerPhoto) => (
    <button key={p.id} type="button" onClick={() => setZoom(p)} className="block w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-left">
      {p.url
        ? <img src={p.url} alt={`${PHOTO_KIND_LABELS[p.kind]} ${p.taken_at}`} loading="lazy" className="aspect-square w-full object-cover" />
        : <div className="flex aspect-square items-center justify-center text-xs text-slate-400">indisponível</div>}
      <div className="px-2 py-1 text-xs text-slate-600">
        {new Date(`${p.taken_at}T12:00:00`).toLocaleDateString('pt-BR')}
        {p.caption ? ` · ${p.caption}` : ''}
      </div>
    </button>
  );

  return (
    <div className="space-y-4">
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}

      {!readOnly && (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold">Adicionar fotos</h3>
          <div className="flex flex-wrap gap-2">
            <select className="rounded border p-2" value={kind} onChange={e => setKind(e.target.value as PhotoKind)}>
              <option value="before">Antes</option>
              <option value="after">Depois</option>
            </select>
            <input className="rounded border p-2" type="date" value={takenAt} max={today()} onChange={e => setTakenAt(e.target.value)} />
          </div>
          <input className="w-full rounded border p-2" list="photo-labels" maxLength={80}
            placeholder="Grupo (ex.: Limpeza de pele) — junta antes e depois" value={label} onChange={e => setLabel(e.target.value)} />
          <datalist id="photo-labels">{labels.map(l => <option key={l} value={l} />)}</datalist>
          <input className="w-full rounded border p-2" maxLength={200} placeholder="Legenda (opcional)" value={caption} onChange={e => setCaption(e.target.value)} />
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy}
            onChange={e => void send(e.target.files)} className="block w-full text-sm" />
          {busy && <p className="text-xs text-slate-500">Enviando…</p>}
          <p className="text-xs text-slate-500">JPG, PNG ou WebP. Fotos grandes são reduzidas automaticamente. Só a sua empresa vê estas fotos.</p>
        </div>
      )}

      {loading && <p className="text-sm text-slate-500">Carregando…</p>}
      {!loading && groups.length === 0 && <p className="text-sm text-slate-500">Nenhuma foto ainda.</p>}

      {groups.map(g => (
        <section key={g.key} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="font-semibold">{g.label}</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(['before', 'after'] as PhotoKind[]).map(k => {
              const list = k === 'before' ? g.before : g.after;
              return (
                <div key={k} className="space-y-2">
                  <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{PHOTO_KIND_LABELS[k]}</div>
                  {list.length === 0
                    ? <div className="rounded-lg border border-dashed p-6 text-center text-xs text-slate-400">sem foto</div>
                    : <div className="grid grid-cols-2 gap-2">{list.map(renderThumb)}</div>}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" onClick={() => setZoom(null)}>
          <div className="max-h-full w-full max-w-3xl space-y-2 overflow-auto rounded-2xl bg-white p-4" onClick={e => e.stopPropagation()}>
            {zoom.url && <img src={zoom.url} alt="" className="mx-auto max-h-[70vh] w-auto rounded-lg" />}
            <div className="text-sm text-slate-600">
              {PHOTO_KIND_LABELS[zoom.kind]} · {new Date(`${zoom.taken_at}T12:00:00`).toLocaleDateString('pt-BR')}
              {zoom.session_label ? ` · ${zoom.session_label}` : ''}{zoom.caption ? ` · ${zoom.caption}` : ''}
            </div>
            <div className="flex gap-2">
              <button className="rounded border px-3 py-1.5 text-sm" onClick={() => setZoom(null)}>Fechar</button>
              {!readOnly && (
                <>
                  <button className="rounded border px-3 py-1.5 text-sm" onClick={() => void flip(zoom)}>
                    Mover para "{PHOTO_KIND_LABELS[zoom.kind === 'before' ? 'after' : 'before']}"
                  </button>
                  <button className="ml-auto rounded border border-rose-300 px-3 py-1.5 text-sm text-rose-600" onClick={() => void remove(zoom)}>Excluir</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

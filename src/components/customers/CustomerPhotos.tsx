import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Card } from '../ui/custom/Card';
import { Button } from '../ui/custom/Button';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { Modal } from '../ui/custom/Modal';
import { Select } from '../ui/custom/Select';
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
    <button key={p.id} type="button" onClick={() => setZoom(p)} className="block w-full overflow-hidden rounded-xl border border-gray-200 bg-gray-50 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
      {p.url
        ? <img src={p.url} alt={`${PHOTO_KIND_LABELS[p.kind]} ${p.taken_at}`} loading="lazy" className="aspect-square w-full object-cover" />
        : <div className="flex aspect-square items-center justify-center text-xs text-gray-400">indisponível</div>}
      <div className="px-2 py-1 text-xs text-gray-600 [overflow-wrap:anywhere]">
        {new Date(`${p.taken_at}T12:00:00`).toLocaleDateString('pt-BR')}
        {p.caption ? ` · ${p.caption}` : ''}
      </div>
    </button>
  );

  return (
    <div className="space-y-4">
      {err && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}

      {!readOnly && (
        <Card className="space-y-3">
          <h3 className="font-display text-base font-semibold text-gray-900">Adicionar fotos</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Momento"
              className="!appearance-auto !pr-3"
              value={kind}
              onChange={e => setKind(e.target.value as PhotoKind)}
              options={[
                { value: 'before', label: 'Antes' },
                { value: 'after', label: 'Depois' },
              ]}
            />
            <Input label="Data" type="date" value={takenAt} max={today()} onChange={e => setTakenAt(e.target.value)} />
          </div>
          <Input label="Grupo (junta antes e depois)" list="photo-labels" maxLength={80}
            placeholder="Ex.: Limpeza de pele" value={label} onChange={e => setLabel(e.target.value)} />
          <datalist id="photo-labels">{labels.map(l => <option key={l} value={l} />)}</datalist>
          <Input label="Legenda (opcional)" maxLength={200} value={caption} onChange={e => setCaption(e.target.value)} />
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy}
            aria-label="Escolher fotos"
            onChange={e => void send(e.target.files)}
            className="block w-full text-sm text-gray-600 file:mr-3 file:cursor-pointer file:rounded-[12px] file:border-0 file:bg-indigo-700 file:px-4 file:py-2.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-800 disabled:opacity-50" />
          {busy && <p className="text-xs text-gray-500">Enviando…</p>}
          <p className="text-xs text-gray-500">JPG, PNG ou WebP. Fotos grandes são reduzidas automaticamente. Só a sua empresa vê estas fotos.</p>
        </Card>
      )}

      {loading && <p className="text-xs text-gray-500">Carregando…</p>}
      {!loading && groups.length === 0 && (
        <Card>
          <EmptyState icon="inbox" title="Nenhuma foto ainda." />
        </Card>
      )}

      {groups.map(g => (
        <section key={g.key}>
          <Card className="space-y-3">
            <h4 className="font-display text-base font-semibold text-gray-900 [overflow-wrap:anywhere]">{g.label}</h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {(['before', 'after'] as PhotoKind[]).map(k => {
                const list = k === 'before' ? g.before : g.after;
                return (
                  <div key={k} className="space-y-2">
                    <div className="text-xs font-medium uppercase tracking-wide text-gray-500">{PHOTO_KIND_LABELS[k]}</div>
                    {list.length === 0
                      ? <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-400">sem foto</div>
                      : <div className="grid grid-cols-2 gap-2">{list.map(renderThumb)}</div>}
                  </div>
                );
              })}
            </div>
          </Card>
        </section>
      ))}

      {/* Desenhada no <body> para não ficar presa atrás do menu ou do topo */}
      {zoom && createPortal(
        <Modal
          isOpen
          size="wide"
          onClose={() => setZoom(null)}
          title={`${PHOTO_KIND_LABELS[zoom.kind]} · ${new Date(`${zoom.taken_at}T12:00:00`).toLocaleDateString('pt-BR')}`}
        >
          <div className="space-y-3">
            {zoom.url && <img src={zoom.url} alt="" className="mx-auto max-h-[60vh] w-auto max-w-full rounded-xl" />}
            {(zoom.session_label || zoom.caption) && (
              <p className="text-sm text-gray-600 [overflow-wrap:anywhere]">
                {[zoom.session_label, zoom.caption].filter(Boolean).join(' · ')}
              </p>
            )}
            {!readOnly && (
              <div className="flex flex-wrap justify-between gap-2">
                <Button onClick={() => void flip(zoom)}>
                  Mover para "{PHOTO_KIND_LABELS[zoom.kind === 'before' ? 'after' : 'before']}"
                </Button>
                <Button variant="danger" onClick={() => void remove(zoom)}>Excluir</Button>
              </div>
            )}
          </div>
        </Modal>,
        document.body
      )}
    </div>
  );
}

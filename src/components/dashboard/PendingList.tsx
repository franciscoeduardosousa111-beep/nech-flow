import { useCallback, useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { buildPendingItems, type PendingItem, type PendingResult, type PendingSeverity } from '../../lib/pendingItems';

// Pendências REAIS da empresa logada. Só leitura: calculadas quando a tela abre
// (ou quando a pessoa clica em "Atualizar"). Nada é enviado, agendado ou alterado aqui.

const SEVERITY_STYLE: Record<PendingSeverity, { dot: string; label: string }> = {
  high: { dot: 'bg-red-500', label: 'Urgente' },
  medium: { dot: 'bg-amber-500', label: 'Atenção' },
  low: { dot: 'bg-slate-400', label: 'Quando puder' },
};

async function fetchPending(token: string, companyId: string): Promise<PendingResult> {
  const res = await fetch(`/api/companies/${encodeURIComponent(companyId)}/indicators/pending`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any)?.error || 'Não foi possível carregar as pendências.');
  return data as PendingResult;
}

export function PendingList({ token, companyId }: { token: string; companyId: string }) {
  const [result, setResult] = useState<PendingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await fetchPending(token, companyId));
    } catch (e: any) {
      setResult(null);
      setError(e?.message ?? 'Não foi possível carregar as pendências.');
    } finally {
      setLoading(false);
    }
  }, [token, companyId]);

  useEffect(() => { void load(); }, [load]);

  const items: PendingItem[] = result ? buildPendingItems(result.counts) : [];

  return (
    <section aria-labelledby="pending-title" className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 id="pending-title" className="font-display text-base font-semibold text-gray-900">Pendências</h3>
          <p className="mt-0.5 text-xs text-gray-500">O que está parado e precisa da sua atenção. Atualiza quando você abre o Painel.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading && !result && !error && <p className="mt-4 text-sm text-gray-500">Carregando…</p>}

      {result && items.length === 0 && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
          <CheckCircle2 className="h-4 w-4" /> Nenhuma pendência. Está tudo em dia.
        </div>
      )}

      {result && result.truncated && (
        <p className="mt-3 text-xs text-amber-700">
          Há muitas contas vencidas; os valores em R$ podem estar incompletos. As quantidades de outros itens estão corretas.
        </p>
      )}

      {items.length > 0 && (
        <ul className="mt-4 divide-y divide-gray-100">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-3">
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY_STYLE[item.severity].dot}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900">
                  {item.title}
                  <span className="ml-2 text-xs font-normal text-gray-500">{SEVERITY_STYLE[item.severity].label}</span>
                </p>
                <p className="text-xs text-gray-600">{item.detail}</p>
              </div>
              <Link to={item.to as never} className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline">
                Abrir
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

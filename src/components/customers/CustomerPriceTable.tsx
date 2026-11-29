import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import type { PriceTable } from '../../lib/catalogTypes';
import {
  fetchCustomerPriceTable,
  fetchPriceTables,
  setCustomerPriceTableRequest,
} from '../settings/catalogApi';

const selectClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100';

/**
 * Tabela de preço do cliente (aba Dados da ficha).
 * "Padrão" não é uma tabela: é o preço base do Catálogo. Sem tabela, o cliente paga o preço base.
 * Só administrador e atendente (quem pode ver dinheiro). Não aparece para o visualizador.
 */
export function CustomerPriceTable({ customerId, disabled }: { customerId: string; disabled: boolean }) {
  const { authAccessToken, activeCompanyId } = useSession();

  const [tables, setTables] = useState<PriceTable[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const [value, setValue] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!authAccessToken || !activeCompanyId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDone(false);
    Promise.all([
      fetchPriceTables(authAccessToken, activeCompanyId),
      fetchCustomerPriceTable(authAccessToken, activeCompanyId, customerId),
    ])
      .then(([list, current]) => {
        if (cancelled) return;
        setTables(list.items);
        setSaved(current.price_table_id);
        setValue(current.price_table_id ?? '');
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Não foi possível carregar a tabela de preço.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authAccessToken, activeCompanyId, customerId]);

  const save = async () => {
    if (!authAccessToken || !activeCompanyId) return;
    setSaving(true);
    setError(null);
    setDone(false);
    try {
      const next = await setCustomerPriceTableRequest(authAccessToken, activeCompanyId, customerId, value || null);
      setSaved(next.price_table_id);
      setValue(next.price_table_id ?? '');
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a tabela de preço.');
    } finally {
      setSaving(false);
    }
  };

  // Mostra as tabelas ativas e, se o cliente já está numa tabela desativada, mantém ela visível.
  const options = tables.filter((t) => t.is_active || t.id === saved);
  const dirty = value !== (saved ?? '');

  return (
    <div className="space-y-3 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
      <div>
        <p className="text-sm font-bold text-gray-900">Tabela de preço</p>
        <p className="text-xs text-gray-500">
          Sem tabela, o cliente paga o preço base do Catálogo. Quem cadastra as tabelas é o administrador, em Ajustes.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
      {done && !error && (
        <p className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-medium text-green-700">
          <Check className="h-4 w-4" /> Tabela de preço salva.
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <select
            aria-label="Tabela de preço do cliente"
            className={selectClass}
            value={value}
            disabled={disabled || saving}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              setValue(e.target.value);
              setDone(false);
            }}
          >
            <option value="">Padrão (preço base)</option>
            {options.map((t) => (
              <option key={t.id} value={t.id}>
                {t.is_active ? t.name : `${t.name} (desativada)`}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={disabled || saving || !dirty}
            onClick={() => void save()}
            className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            {saving ? 'Salvando…' : 'Salvar tabela'}
          </button>
        </div>
      )}
    </div>
  );
}

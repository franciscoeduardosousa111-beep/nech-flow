import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, ShieldAlert, Table2 } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import type { PriceTable, PriceTablePricesResult } from '../../lib/catalogTypes';
import { priceDiff } from '../../lib/catalogFormat';
import { centsToInput, formatBRL, parseMoneyAllowZero } from '../../lib/financeFormat';
import {
  createPriceTableRequest,
  fetchPriceTablePrices,
  fetchPriceTables,
  setPriceTablePriceRequest,
  updatePriceTableRequest,
} from './catalogApi';

const NAME_MAX = 60;

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100';

export function PriceTablesPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const canManage = currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech';

  const [tables, setTables] = useState<PriceTable[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyTableId, setBusyTableId] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [prices, setPrices] = useState<PriceTablePricesResult | null>(null);
  const [pricesLoading, setPricesLoading] = useState(false);
  /** Texto digitado por item (só enquanto difere do que está salvo). */
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !canManage) {
      setTables(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPriceTables(authAccessToken, activeCompanyId);
      setTables(data.items);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar as tabelas de preço.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, canManage]);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  const loadPrices = useCallback(
    async (tableId: string) => {
      if (!authAccessToken || !activeCompanyId) return;
      setPricesLoading(true);
      setError(null);
      try {
        const data = await fetchPriceTablePrices(authAccessToken, activeCompanyId, tableId);
        setPrices(data);
        setDrafts({});
      } catch (err: any) {
        setPrices(null);
        setError(err?.message || 'Não foi possível carregar os preços da tabela.');
      } finally {
        setPricesLoading(false);
      }
    },
    [authAccessToken, activeCompanyId]
  );

  useEffect(() => {
    if (selectedId) void loadPrices(selectedId);
    else setPrices(null);
  }, [selectedId, loadPrices]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authAccessToken || !activeCompanyId) return;
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setError('Informe o nome da tabela.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const created = await createPriceTableRequest(authAccessToken, activeCompanyId, { name: clean });
      setName('');
      await loadTables();
      setSelectedId(created.id);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível cadastrar a tabela.');
    } finally {
      setCreating(false);
    }
  };

  const toggleTable = async (table: PriceTable) => {
    if (!authAccessToken || !activeCompanyId) return;
    setBusyTableId(table.id);
    setError(null);
    try {
      await updatePriceTableRequest(authAccessToken, activeCompanyId, table.id, { is_active: !table.is_active });
      await loadTables();
      if (selectedId === table.id) await loadPrices(table.id);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a alteração.');
    } finally {
      setBusyTableId(null);
    }
  };

  const savePrice = async (itemId: string) => {
    if (!authAccessToken || !activeCompanyId || !selectedId) return;
    const raw = (drafts[itemId] ?? '').trim();
    let cents: number | null = null;
    if (raw !== '') {
      cents = parseMoneyAllowZero(raw);
      if (cents === null) {
        setError('Informe um preço válido, por exemplo 70,00, ou deixe em branco para voltar ao preço base.');
        return;
      }
    }
    setBusyItemId(itemId);
    setError(null);
    try {
      const row = await setPriceTablePriceRequest(authAccessToken, activeCompanyId, selectedId, itemId, cents);
      setPrices((cur) =>
        cur ? { ...cur, rows: cur.rows.map((r) => (r.item_id === itemId ? { ...r, price_cents: row.price_cents } : r)) } : cur
      );
      setDrafts((cur) => {
        const next = { ...cur };
        delete next[itemId];
        return next;
      });
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar o preço.');
    } finally {
      setBusyItemId(null);
    }
  };

  if (!isAuthenticatedWorkspace) {
    return (
      <div className="mx-auto max-w-3xl rounded-3xl border border-gray-200 bg-white p-6 text-sm text-gray-600 shadow-sm">
        Entre com uma empresa para ver as tabelas de preço.
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>Só administradores da empresa podem ver e gerenciar as tabelas de preço.</p>
      </div>
    );
  }

  const activeCount = (tables || []).filter((t) => t.is_active).length;

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-gray-900">Tabelas de preço</h2>
          <p className="text-xs text-gray-500">Preços diferentes para grupos de clientes, só onde você precisar.</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
          <Table2 className="h-5 w-5" />
        </span>
      </header>

      <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
        O "Padrão" é o preço base do Catálogo: quem não tem tabela paga o preço base. Em cada tabela, preencha só os
        itens com preço diferente; o que ficar em branco vale o preço base. Nenhuma tabela é excluída: desativar só
        tira a tabela da escolha na ficha do cliente.
      </p>

      {error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <form onSubmit={create} className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <label className="block text-xs font-semibold text-gray-600">
          Nova tabela
          <div className="mt-1 flex flex-col gap-3 sm:flex-row">
            <input
              className={inputClass}
              value={name}
              maxLength={NAME_MAX}
              placeholder="Ex.: Atacado, Parceiros, Mensalistas"
              onChange={(e) => setName(e.target.value)}
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> {creating ? 'Salvando…' : 'Cadastrar'}
            </button>
          </div>
        </label>
      </form>

      {loading && !tables && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      )}

      {tables && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <p className="text-xs text-gray-500">{`${tables.length} no total, ${activeCount} ativas`}</p>
          <ul className="mt-2 divide-y divide-gray-100">
            {tables.map((t) => {
              const selected = selectedId === t.id;
              return (
                <li key={t.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{t.name}</p>
                    <p className="mt-0.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          t.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {t.is_active ? 'Ativa' : 'Desativada'}
                      </span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedId(selected ? null : t.id)}
                      className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
                        selected
                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                          : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {selected ? 'Fechar preços' : 'Preços'}
                    </button>
                    <button
                      type="button"
                      disabled={busyTableId === t.id}
                      onClick={() => void toggleTable(t)}
                      className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      {busyTableId === t.id ? 'Salvando…' : t.is_active ? 'Desativar' : 'Reativar'}
                    </button>
                  </div>
                </li>
              );
            })}
            {tables.length === 0 && (
              <li className="py-4 text-sm text-gray-600">
                Nenhuma tabela cadastrada ainda. Sem tabelas, todos os clientes pagam o preço base do Catálogo.
              </li>
            )}
          </ul>
        </div>
      )}

      {selectedId && (
        <div className="rounded-3xl border border-indigo-100 bg-white p-6 shadow-sm">
          <p className="text-sm font-bold text-gray-900">
            {prices ? `Preços da tabela ${prices.table.name}` : 'Preços da tabela'}
          </p>
          {pricesLoading && (
            <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          )}
          {prices && !pricesLoading && (
            <ul className="mt-2 divide-y divide-gray-100">
              {prices.rows.map((row) => {
                const draftValue = drafts[row.item_id];
                const shown = draftValue !== undefined ? draftValue : row.price_cents === null ? '' : centsToInput(row.price_cents);
                const dirty = draftValue !== undefined;
                const diff = priceDiff(row.base_price_cents, row.price_cents);
                return (
                  <li key={row.item_id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">{row.name}</p>
                      <p className="text-xs text-gray-500">
                        Preço base {formatBRL(row.base_price_cents)}
                        {row.price_cents === null && ' · usando o preço base'}
                        {diff.tone === 'lower' && ` · ${formatBRL(diff.cents)} mais barato`}
                        {diff.tone === 'higher' && ` · ${formatBRL(diff.cents)} mais caro`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        className={`${inputClass} w-32`}
                        inputMode="decimal"
                        aria-label={`Preço de ${row.name} nesta tabela`}
                        value={shown}
                        placeholder={centsToInput(row.base_price_cents)}
                        onChange={(e) => setDrafts((cur) => ({ ...cur, [row.item_id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        disabled={!dirty || busyItemId === row.item_id}
                        onClick={() => void savePrice(row.item_id)}
                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                      >
                        {busyItemId === row.item_id ? 'Salvando…' : 'Salvar'}
                      </button>
                    </div>
                  </li>
                );
              })}
              {prices.rows.length === 0 && (
                <li className="py-3 text-sm text-gray-600">
                  O Catálogo ainda não tem itens ativos. Cadastre os itens primeiro na aba Catálogo.
                </li>
              )}
            </ul>
          )}
          {prices && !pricesLoading && prices.rows.length > 0 && (
            <p className="mt-3 text-xs text-gray-500">
              Deixe o campo em branco e salve para voltar ao preço base daquele item.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

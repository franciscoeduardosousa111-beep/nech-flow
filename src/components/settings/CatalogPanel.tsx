import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, ShieldAlert, Tag } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import type { CatalogItem } from '../../lib/catalogTypes';
import { marginPercent } from '../../lib/catalogFormat';
import { centsToInput, formatBRL, parseMoneyAllowZero } from '../../lib/financeFormat';
import { createCatalogItemRequest, fetchCatalogItems, updateCatalogItemRequest } from './catalogApi';

const NAME_MAX = 80;

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100';

type Draft = { name: string; price: string; cost: string };

export function CatalogPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const canManage = currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech';

  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newItem, setNewItem] = useState<Draft>({ name: '', price: '', cost: '' });
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ name: '', price: '', cost: '' });
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !canManage) {
      setItems(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCatalogItems(authAccessToken, activeCompanyId);
      setItems(data.items);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar o catálogo.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, canManage]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Lê nome, preço e custo digitados. Devolve null (e mostra o erro) se algo estiver inválido. */
  const readDraft = (d: Draft): { name: string; base_price_cents: number; cost_cents: number } | null => {
    const name = d.name.trim().replace(/\s+/g, ' ');
    if (!name) {
      setError('Informe o nome do item.');
      return null;
    }
    const price = parseMoneyAllowZero(d.price);
    if (price === null) {
      setError('Informe um preço válido, por exemplo 80,00.');
      return null;
    }
    const cost = d.cost.trim() === '' ? 0 : parseMoneyAllowZero(d.cost);
    if (cost === null) {
      setError('Informe um custo válido, por exemplo 25,00, ou deixe em branco.');
      return null;
    }
    return { name, base_price_cents: price, cost_cents: cost };
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authAccessToken || !activeCompanyId) return;
    setError(null);
    const payload = readDraft(newItem);
    if (!payload) return;
    setCreating(true);
    try {
      await createCatalogItemRequest(authAccessToken, activeCompanyId, payload);
      setNewItem({ name: '', price: '', cost: '' });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível cadastrar o item.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (item: CatalogItem) => {
    setError(null);
    setEditingId(item.id);
    setDraft({
      name: item.name,
      price: centsToInput(item.base_price_cents),
      cost: centsToInput(item.cost_cents),
    });
  };

  const saveEdit = async (item: CatalogItem) => {
    if (!authAccessToken || !activeCompanyId) return;
    setError(null);
    const payload = readDraft(draft);
    if (!payload) return;
    setBusyId(item.id);
    try {
      await updateCatalogItemRequest(authAccessToken, activeCompanyId, item.id, payload);
      setEditingId(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a alteração.');
    } finally {
      setBusyId(null);
    }
  };

  const toggle = async (item: CatalogItem) => {
    if (!authAccessToken || !activeCompanyId) return;
    setBusyId(item.id);
    setError(null);
    try {
      await updateCatalogItemRequest(authAccessToken, activeCompanyId, item.id, { is_active: !item.is_active });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a alteração.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isAuthenticatedWorkspace) {
    return (
      <div className="mx-auto max-w-3xl rounded-3xl border border-gray-200 bg-white p-6 text-sm text-gray-600 shadow-sm">
        Entre com uma empresa para ver o catálogo.
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>Só administradores da empresa podem ver e gerenciar o catálogo.</p>
      </div>
    );
  }

  const activeCount = (items || []).filter((i) => i.is_active).length;

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-gray-900">Catálogo</h2>
          <p className="text-xs text-gray-500">Os serviços ou produtos que você vende, com o preço base e o custo.</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
          <Tag className="h-5 w-5" />
        </span>
      </header>

      <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
        O preço base é o que vale para quem não tem tabela de preço. Nas Tabelas de preço você define valores
        diferentes só para os itens que precisar. Nenhum item é excluído: desativar só tira o item das novas
        escolhas. O custo serve para você ver a margem e não aparece para o cliente.
      </p>

      {error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <form onSubmit={create} className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-bold text-gray-900">Novo item</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
          <label className="block text-xs font-semibold text-gray-600">
            Nome
            <input
              className={`${inputClass} mt-1`}
              value={newItem.name}
              maxLength={NAME_MAX}
              placeholder="Ex.: Consulta, Corte, Bolo de pote"
              onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
            />
          </label>
          <label className="block text-xs font-semibold text-gray-600">
            Preço base (R$)
            <input
              className={`${inputClass} mt-1`}
              inputMode="decimal"
              value={newItem.price}
              placeholder="80,00"
              onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
            />
          </label>
          <label className="block text-xs font-semibold text-gray-600">
            Custo (R$)
            <input
              className={`${inputClass} mt-1`}
              inputMode="decimal"
              value={newItem.cost}
              placeholder="opcional"
              onChange={(e) => setNewItem({ ...newItem, cost: e.target.value })}
            />
          </label>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> {creating ? 'Salvando…' : 'Cadastrar'}
          </button>
        </div>
      </form>

      {loading && !items && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      )}

      {items && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <p className="text-xs text-gray-500">{`${items.length} no total, ${activeCount} ativos`}</p>
          <ul className="mt-2 divide-y divide-gray-100">
            {items.map((item) => {
              const editing = editingId === item.id;
              const margin = marginPercent(item.base_price_cents, item.cost_cents);
              return (
                <li key={item.id} className="py-4">
                  {editing ? (
                    <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
                      <label className="block text-xs font-semibold text-gray-600">
                        Nome
                        <input
                          className={`${inputClass} mt-1`}
                          value={draft.name}
                          maxLength={NAME_MAX}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        />
                      </label>
                      <label className="block text-xs font-semibold text-gray-600">
                        Preço base (R$)
                        <input
                          className={`${inputClass} mt-1`}
                          inputMode="decimal"
                          value={draft.price}
                          onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                        />
                      </label>
                      <label className="block text-xs font-semibold text-gray-600">
                        Custo (R$)
                        <input
                          className={`${inputClass} mt-1`}
                          inputMode="decimal"
                          value={draft.cost}
                          onChange={(e) => setDraft({ ...draft, cost: e.target.value })}
                        />
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void saveEdit(item)}
                          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          {busyId === item.id ? 'Salvando…' : 'Salvar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">{item.name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              item.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {item.is_active ? 'Ativo' : 'Desativado'}
                          </span>
                          <span>Preço {formatBRL(item.base_price_cents)}</span>
                          <span>Custo {formatBRL(item.cost_cents)}</span>
                          {margin !== null && <span>Margem {String(margin).replace('.', ',')}%</span>}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => startEdit(item)}
                          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void toggle(item)}
                          className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                            item.is_active
                              ? 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                              : 'bg-indigo-600 text-white hover:bg-indigo-700'
                          }`}
                        >
                          {busyId === item.id ? 'Salvando…' : item.is_active ? 'Desativar' : 'Reativar'}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
            {items.length === 0 && (
              <li className="py-4 text-sm text-gray-600">
                Nenhum item cadastrado ainda. Cadastre o primeiro acima.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

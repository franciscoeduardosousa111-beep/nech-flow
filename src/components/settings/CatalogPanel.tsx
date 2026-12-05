import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, ShieldAlert } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import type { CatalogItem } from '../../lib/catalogTypes';
import { marginPercent } from '../../lib/catalogFormat';
import { centsToInput, formatBRL, parseMoneyAllowZero } from '../../lib/financeFormat';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { SectionHeading } from '../ui/custom/PageHeading';
import { createCatalogItemRequest, fetchCatalogItems, updateCatalogItemRequest } from './catalogApi';

const NAME_MAX = 80;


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
      <Card className="mx-auto max-w-3xl !p-6 text-sm text-gray-600">Entre com uma empresa para ver o catálogo.</Card>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-[24px] border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>Só administradores da empresa podem ver e gerenciar o catálogo.</p>
      </div>
    );
  }

  const activeCount = (items || []).filter((i) => i.is_active).length;

  return (
    <div className="space-y-5">
      <SectionHeading title="Catálogo" subtitle="Os serviços ou produtos que você vende, com o preço base e o custo." />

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

      <Card className="!p-6">
        <form onSubmit={create}>
          <p className="font-display text-base font-semibold text-gray-900">Novo item</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
            <Input
              label="Nome"
              value={newItem.name}
              maxLength={NAME_MAX}
              placeholder="Ex.: Consulta, Corte, Bolo de pote"
              onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
            />
            <Input
              label="Preço base (R$)"
              inputMode="decimal"
              value={newItem.price}
              placeholder="80,00"
              onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
            />
            <Input
              label="Custo (R$)"
              inputMode="decimal"
              value={newItem.cost}
              placeholder="opcional"
              onChange={(e) => setNewItem({ ...newItem, cost: e.target.value })}
            />
            <Button type="submit" variant="primary" isLoading={creating}>
              {!creating && <Plus className="h-4 w-4" />} Cadastrar
            </Button>
          </div>
        </form>
      </Card>

      {loading && !items && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      )}

      {items && (
        <Card className="!p-6">
          <p className="text-xs text-gray-500">{`${items.length} no total, ${activeCount} ativos`}</p>
          <ul className="mt-2 divide-y divide-gray-100">
            {items.map((item) => {
              const editing = editingId === item.id;
              const margin = marginPercent(item.base_price_cents, item.cost_cents);
              return (
                <li key={item.id} className="py-4">
                  {editing ? (
                    <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
                      <Input
                        label="Nome"
                        value={draft.name}
                        maxLength={NAME_MAX}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      />
                      <Input
                        label="Preço base (R$)"
                        inputMode="decimal"
                        value={draft.price}
                        onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                      />
                      <Input
                        label="Custo (R$)"
                        inputMode="decimal"
                        value={draft.cost}
                        onChange={(e) => setDraft({ ...draft, cost: e.target.value })}
                      />
                      <div className="flex gap-2">
                        <Button variant="primary" disabled={busyId === item.id} onClick={() => void saveEdit(item)}>
                          {busyId === item.id ? 'Salvando…' : 'Salvar'}
                        </Button>
                        <Button onClick={() => setEditingId(null)}>Cancelar</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">{item.name}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                          <Badge tone={item.is_active ? 'success' : 'muted'}>{item.is_active ? 'Ativo' : 'Desativado'}</Badge>
                          <span>Preço {formatBRL(item.base_price_cents)}</span>
                          <span>Custo {formatBRL(item.cost_cents)}</span>
                          {margin !== null && <span>Margem {String(margin).replace('.', ',')}%</span>}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button disabled={busyId === item.id} onClick={() => startEdit(item)}>
                          Editar
                        </Button>
                        <Button
                          variant={item.is_active ? 'default' : 'primary'}
                          disabled={busyId === item.id}
                          onClick={() => void toggle(item)}
                        >
                          {busyId === item.id ? 'Salvando…' : item.is_active ? 'Desativar' : 'Reativar'}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {items.length === 0 && (
            <EmptyState
              icon="package"
              title="Nenhum item cadastrado ainda."
              description="Cadastre o primeiro acima."
              className="!py-8"
            />
          )}
        </Card>
      )}
    </div>
  );
}

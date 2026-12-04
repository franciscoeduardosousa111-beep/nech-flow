import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Loader2, Package, Pencil, Plus, ShieldAlert, Shield } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { STOCK_UNITS, type StockItem, type StockKind, type StockMovement, type StockUnit } from '../../lib/stockTypes';
import {
  STOCK_KIND_LABELS,
  STOCK_UNIT_LABELS,
  formatStockQuantity,
  parseStockQuantityInput,
} from '../../lib/stockFormat';
import {
  addStockMovementRequest,
  createStockItemRequest,
  fetchStockItems,
  fetchStockMovements,
  updateStockItemRequest,
} from './stockApi';
import { buildSectorSample, type EstoqueExemplo } from '../../demo/sampleData';

const NAME_MAX = 80;
const REASON_MAX = 120;

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100';

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function StockPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole, isDemoDiagnostico } = useSession();
  const { key: verticalKey } = useVertical();
  const canMove =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';
  const canManage = currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech';

  // Demo data
  const demoData = isDemoDiagnostico ? buildSectorSample(verticalKey) : null;

  const [items, setItems] = useState<StockItem[] | null>(null);
  const [movements, setMovements] = useState<StockMovement[] | null>(null);
  const [filterItemId, setFilterItemId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Novo produto
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState<StockUnit>('un');
  const [creating, setCreating] = useState(false);

  // Renomear
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  // Movimento em andamento (um produto por vez)
  const [moveItemId, setMoveItemId] = useState<string | null>(null);
  const [moveKind, setMoveKind] = useState<StockKind>('in');
  const [moveQty, setMoveQty] = useState('');
  const [moveReason, setMoveReason] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !canMove) {
      setItems(null);
      setMovements(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [itemsData, movementsData] = await Promise.all([
        fetchStockItems(authAccessToken, activeCompanyId),
        fetchStockMovements(authAccessToken, activeCompanyId, filterItemId || null),
      ]);
      setItems(itemsData.items);
      setMovements(movementsData.items);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar o estoque.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, canMove, filterItemId]);

  useEffect(() => {
    void load();
  }, [load]);

  const itemById = useMemo(() => {
    const map = new Map<string, StockItem>();
    for (const item of items || []) map.set(item.id, item);
    return map;
  }, [items]);

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authAccessToken || !activeCompanyId) return;
    const clean = newName.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setError('Informe o nome do produto.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await createStockItemRequest(authAccessToken, activeCompanyId, { name: clean, unit: newUnit });
      setNewName('');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível cadastrar o produto.');
    } finally {
      setCreating(false);
    }
  };

  const saveName = async (item: StockItem) => {
    if (!authAccessToken || !activeCompanyId) return;
    const clean = editName.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setError('Informe o nome do produto.');
      return;
    }
    if (clean === item.name) {
      setEditingId(null);
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      await updateStockItemRequest(authAccessToken, activeCompanyId, item.id, { name: clean });
      setEditingId(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar o novo nome.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (item: StockItem) => {
    if (!authAccessToken || !activeCompanyId) return;
    setBusyId(item.id);
    setError(null);
    try {
      await updateStockItemRequest(authAccessToken, activeCompanyId, item.id, { is_active: !item.is_active });
      if (moveItemId === item.id) setMoveItemId(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a alteração.');
    } finally {
      setBusyId(null);
    }
  };

  const openMove = (item: StockItem, kind: StockKind) => {
    setMoveItemId(item.id);
    setMoveKind(kind);
    setMoveQty('');
    setMoveReason('');
    setError(null);
  };

  const submitMove = async (e: React.FormEvent, item: StockItem) => {
    e.preventDefault();
    if (!authAccessToken || !activeCompanyId) return;
    const quantity = parseStockQuantityInput(moveQty);
    if (quantity === null) {
      setError('Informe a quantidade como número inteiro, sem vírgula nem ponto (de 1 a 1.000.000.000).');
      return;
    }
    if (moveKind === 'out' && quantity > item.balance) {
      setError(`Saldo insuficiente: há ${formatStockQuantity(item.balance, item.unit)} em estoque.`);
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      const reason = moveReason.trim().replace(/\s+/g, ' ');
      await addStockMovementRequest(authAccessToken, activeCompanyId, {
        item_id: item.id,
        kind: moveKind,
        quantity,
        ...(reason ? { reason } : {}),
      });
      setMoveItemId(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível registrar o movimento.');
    } finally {
      setBusyId(null);
    }
  };

  // Modo demo pós-diagnóstico: mostra dados de exemplo
  if (isDemoDiagnostico) {
    const estoqueDemo = demoData?.financeiro?.estoque ?? [];

    return (
      <section className="space-y-5">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-gray-500">Entradas, saídas e saldo</p>
            <h2 className="font-display text-3xl font-bold text-gray-900">Estoque</h2>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
            <Package className="h-5 w-5" />
          </span>
        </header>

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>

        <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
          As quantidades são sempre números inteiros. Para o que se mede em quilo ou litro, use gramas (g) ou mililitros
          (ml). O saldo é a soma das entradas menos as saídas e uma saída nunca pode passar do saldo. Um movimento
          lançado não se altera nem se apaga: se errar, registre o movimento contrário.
        </p>

        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="font-display text-lg font-bold text-gray-900">Produtos</h3>
            <p className="text-xs text-gray-500">{estoqueDemo.length} itens de exemplo</p>
          </div>
          <ul className="divide-y divide-gray-100">
            {estoqueDemo.map((item: EstoqueExemplo) => (
              <li key={item.item} className="py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{item.item}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.baixo ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.baixo ? 'Estoque baixo' : 'OK'}
                      </span>
                      Saldo:{' '}
                      <strong className="text-sm text-gray-900">{item.quantidade} {item.unidade}</strong>
                      <span className="text-gray-500">· Mínimo: {item.minimo} {item.unidade}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-400 cursor-not-allowed"
                      title="Disponível na conta real"
                    >
                      <ArrowDownToLine className="h-4 w-4" /> Entrada
                    </button>
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-400 cursor-not-allowed"
                      title="Disponível na conta real"
                    >
                      <ArrowUpFromLine className="h-4 w-4" /> Saída
                    </button>
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-400 cursor-not-allowed"
                      title="Disponível na conta real"
                    >
                      <Pencil className="h-4 w-4" /> Renomear
                    </button>
                    <button
                      type="button"
                      disabled
                      className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-400 cursor-not-allowed"
                      title="Disponível na conta real"
                    >
                      Desativar
                    </button>
                  </div>
                </div>
              </li>
            ))}
            {estoqueDemo.length === 0 && (
              <li className="py-4 text-sm text-gray-600">Nenhum item de estoque de exemplo para este setor.</li>
            )}
          </ul>
        </div>

        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-gray-900">Histórico de movimentos</h3>
              <p className="text-xs text-gray-500">Em uma conta real, aparecem aqui as entradas e saídas registradas.</p>
            </div>
          </div>
          <ul className="divide-y divide-gray-100">
            <li className="py-3 text-sm text-gray-600">Nenhum movimento registrado na demonstração.</li>
          </ul>
        </div>
      </section>
    );
  }

  if (!isAuthenticatedWorkspace) {
    return (
      <div className="mx-auto max-w-3xl rounded-3xl border border-gray-200 bg-white p-6 text-sm text-gray-600 shadow-sm">
        Entre com uma empresa para ver o estoque.
      </div>
    );
  }

  if (!canMove) {
    return (
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-gray-700">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>Só administradores e atendentes da empresa podem ver o estoque.</p>
      </div>
    );
  }

  const activeCount = (items || []).filter((i) => i.is_active).length;

  return (
    <section className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-gray-500">Entradas, saídas e saldo</p>
          <h2 className="font-display text-3xl font-bold text-gray-900">Estoque</h2>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
          <Package className="h-5 w-5" />
        </span>
      </header>

      <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
        As quantidades são sempre números inteiros. Para o que se mede em quilo ou litro, use gramas (g) ou mililitros
        (ml). O saldo é a soma das entradas menos as saídas e uma saída nunca pode passar do saldo. Um movimento
        lançado não se altera nem se apaga: se errar, registre o movimento contrário.
      </p>

      {error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {canManage && (
        <form onSubmit={createItem} className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <p className="mb-2 text-xs font-semibold text-gray-700">Novo produto</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className={inputClass}
              aria-label="Nome do produto"
              value={newName}
              maxLength={NAME_MAX}
              disabled={creating}
              placeholder="Ex.: Farinha de trigo"
              onChange={(e) => setNewName(e.target.value)}
            />
            <select
              className={`${inputClass} sm:w-48`}
              aria-label="Unidade"
              value={newUnit}
              disabled={creating}
              onChange={(e) => setNewUnit(e.target.value as StockUnit)}
            >
              {STOCK_UNITS.map((u) => (
                <option key={u} value={u}>
                  {STOCK_UNIT_LABELS[u]}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Cadastrar
            </button>
          </div>
          <p className="mt-2 text-[11px] text-gray-500">A unidade não pode ser trocada depois de cadastrado.</p>
        </form>
      )}

      {loading && !items ? (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando estoque…
        </div>
      ) : (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="font-display text-lg font-bold text-gray-900">Produtos</h3>
            <p className="text-xs text-gray-500">{items ? `${items.length} no total, ${activeCount} ativos` : ''}</p>
          </div>
          <ul className="divide-y divide-gray-100">
            {(items || []).map((item) => (
              <li key={item.id} className="py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    {editingId === item.id ? (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          className={inputClass}
                          aria-label="Novo nome do produto"
                          value={editName}
                          maxLength={NAME_MAX}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void saveName(item)}
                          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <p className="truncate text-sm font-semibold text-gray-900">{item.name}</p>
                    )}
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {item.is_active ? 'Ativo' : 'Desativado'}
                      </span>
                      Saldo:{' '}
                      <strong className="text-sm text-gray-900">{formatStockQuantity(item.balance, item.unit)}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {item.is_active && (
                      <>
                        <button
                          type="button"
                          onClick={() => openMove(item, 'in')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <ArrowDownToLine className="h-4 w-4" /> Entrada
                        </button>
                        <button
                          type="button"
                          onClick={() => openMove(item, 'out')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                        >
                          <ArrowUpFromLine className="h-4 w-4" /> Saída
                        </button>
                      </>
                    )}
                    {canManage && editingId !== item.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditName(item.name);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        <Pencil className="h-4 w-4" /> Renomear
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void toggleActive(item)}
                        className={`rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-50 ${
                          item.is_active
                            ? 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        {item.is_active ? 'Desativar' : 'Reativar'}
                      </button>
                    )}
                  </div>
                </div>

                {moveItemId === item.id && item.is_active && (
                  <form
                    onSubmit={(e) => void submitMove(e, item)}
                    className="mt-3 space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-4"
                  >
                    <p className="text-xs font-semibold text-gray-700">
                      {STOCK_KIND_LABELS[moveKind]} de {item.name} (em {item.unit})
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        className={`${inputClass} sm:w-40`}
                        aria-label="Quantidade"
                        inputMode="numeric"
                        value={moveQty}
                        maxLength={10}
                        placeholder="Quantidade"
                        onChange={(e) => setMoveQty(e.target.value)}
                      />
                      <input
                        className={inputClass}
                        aria-label="Motivo (opcional)"
                        value={moveReason}
                        maxLength={REASON_MAX}
                        placeholder="Motivo (opcional). Ex.: compra do fornecedor"
                        onChange={(e) => setMoveReason(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busyId === item.id}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {busyId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Registrar{' '}
                        {moveKind === 'in' ? 'entrada' : 'saída'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMoveItemId(null)}
                        className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
            {items && items.length === 0 && (
              <li className="py-4 text-sm text-gray-600">
                {canManage
                  ? 'Nenhum produto cadastrado ainda. Cadastre o primeiro acima.'
                  : 'Nenhum produto cadastrado ainda. Peça a um administrador para cadastrar.'}
              </li>
            )}
          </ul>
        </div>
      )}

      <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-gray-900">Histórico de movimentos</h3>
            <p className="text-xs text-gray-500">Os 100 mais recentes, do mais novo para o mais antigo.</p>
          </div>
          <select
            className={`${inputClass} sm:w-64`}
            aria-label="Filtrar por produto"
            value={filterItemId}
            onChange={(e) => setFilterItemId(e.target.value)}
          >
            <option value="">Todos os produtos</option>
            {(items || []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </div>
        <ul className="divide-y divide-gray-100">
          {(movements || []).map((m) => {
            const item = itemById.get(m.item_id);
            return (
              <li key={m.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">{item ? item.name : 'Produto'}</p>
                  <p className="text-xs text-gray-500">
                    {formatWhen(m.created_at)}
                    {m.reason ? ` · ${m.reason}` : ''}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    m.kind === 'in' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {m.kind === 'in' ? '+' : '−'} {item ? formatStockQuantity(m.quantity, item.unit) : m.quantity}
                </span>
              </li>
            );
          })}
          {movements && movements.length === 0 && (
            <li className="py-3 text-sm text-gray-600">Nenhum movimento registrado ainda.</li>
          )}
        </ul>
      </div>
    </section>
  );
}

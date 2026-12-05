import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Loader2,
  Package,
  Pencil,
  Plus,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { STOCK_UNITS, type StockItem, type StockKind, type StockMovement, type StockUnit } from '../../lib/stockTypes';
import {
  STOCK_KIND_LABELS,
  STOCK_UNIT_LABELS,
  formatStockQuantity,
  parseStockQuantityInput,
} from '../../lib/stockFormat';
import { StatCard } from '../ui/StatCard';
import { Badge } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { Modal } from '../ui/custom/Modal';
import { PageHeading } from '../ui/custom/PageHeading';
import { SearchInput } from '../ui/custom/SearchInput';
import { Select } from '../ui/custom/Select';
import { Table, type Column } from '../ui/custom/Table';
import { Tabs } from '../ui/custom/Tabs';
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

type Tab = 'items' | 'history';

const TAB_LIST: { id: Tab; label: string }[] = [
  { id: 'items', label: 'Em estoque' },
  { id: 'history', label: 'Histórico de movimentos' },
];

type StatusFilter = 'all' | 'active' | 'inactive' | 'zero';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos os produtos' },
  { value: 'active', label: 'Somente ativos' },
  { value: 'inactive', label: 'Somente desativados' },
  { value: 'zero', label: 'Ativos sem saldo' },
];

const UNIT_OPTIONS = STOCK_UNITS.map((u) => ({ value: u, label: STOCK_UNIT_LABELS[u] }));

const INFO_NOTE =
  'As quantidades são sempre números inteiros. Para o que se mede em quilo ou litro, use gramas (g) ou mililitros (ml). O saldo é a soma das entradas menos as saídas e uma saída nunca pode passar do saldo. Um movimento lançado não se altera nem se apaga: se errar, registre o movimento contrário.';

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function Header({ action }: { action?: React.ReactNode }) {
  return <PageHeading title="Estoque" subtitle="Entradas, saídas e saldo" actions={action} />;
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

  const [tab, setTab] = useState<Tab>('items');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [items, setItems] = useState<StockItem[] | null>(null);
  const [movements, setMovements] = useState<StockMovement[] | null>(null);
  const [filterItemId, setFilterItemId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Novo produto
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState<StockUnit>('un');
  const [creating, setCreating] = useState(false);

  // Renomear (janela)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Movimento em andamento (um produto por vez, em janela)
  const [moveItemId, setMoveItemId] = useState<string | null>(null);
  const [moveKind, setMoveKind] = useState<StockKind>('in');
  const [moveQty, setMoveQty] = useState('');
  const [moveReason, setMoveReason] = useState('');
  const [moveError, setMoveError] = useState<string | null>(null);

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

  const visibleItems = useMemo(() => {
    const term = normalizeText(search.trim());
    return (items || []).filter((item) => {
      if (term && !normalizeText(item.name).includes(term)) return false;
      if (statusFilter === 'active') return item.is_active;
      if (statusFilter === 'inactive') return !item.is_active;
      if (statusFilter === 'zero') return item.is_active && item.balance === 0;
      return true;
    });
  }, [items, search, statusFilter]);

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
      setShowNew(false);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível cadastrar o produto.');
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (item: StockItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditError(null);
  };

  const saveName = async (e: React.FormEvent, item: StockItem) => {
    e.preventDefault();
    if (!authAccessToken || !activeCompanyId) return;
    const clean = editName.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setEditError('Informe o nome do produto.');
      return;
    }
    if (clean === item.name) {
      setEditingId(null);
      return;
    }
    setBusyId(item.id);
    setEditError(null);
    try {
      await updateStockItemRequest(authAccessToken, activeCompanyId, item.id, { name: clean });
      setEditingId(null);
      await load();
    } catch (err: any) {
      setEditError(err?.message || 'Não foi possível salvar o novo nome.');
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
    setMoveError(null);
  };

  const submitMove = async (e: React.FormEvent, item: StockItem) => {
    e.preventDefault();
    if (!authAccessToken || !activeCompanyId) return;
    const quantity = parseStockQuantityInput(moveQty);
    if (quantity === null) {
      setMoveError('Informe a quantidade como número inteiro, sem vírgula nem ponto (de 1 a 1.000.000.000).');
      return;
    }
    if (moveKind === 'out' && quantity > item.balance) {
      setMoveError(`Saldo insuficiente: há ${formatStockQuantity(item.balance, item.unit)} em estoque.`);
      return;
    }
    setBusyId(item.id);
    setMoveError(null);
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
      setMoveError(err?.message || 'Não foi possível registrar o movimento.');
    } finally {
      setBusyId(null);
    }
  };

  // Modo demo pós-diagnóstico: mostra dados de exemplo
  if (isDemoDiagnostico) {
    const estoqueDemo = demoData?.financeiro?.estoque ?? [];
    const baixoCount = estoqueDemo.filter((i) => i.baixo).length;

    const demoColumns: Column<EstoqueExemplo>[] = [
      {
        key: 'item',
        header: 'Produto',
        render: (row) => <span className="font-semibold text-gray-900">{row.item}</span>,
      },
      {
        key: 'quantidade',
        header: 'Saldo',
        render: (row) => (
          <span className="font-semibold tabular-nums text-gray-900">
            {row.quantidade} {row.unidade}
          </span>
        ),
      },
      {
        key: 'minimo',
        header: 'Mínimo',
        render: (row) => (
          <span className="tabular-nums text-gray-600">
            {row.minimo} {row.unidade}
          </span>
        ),
      },
      {
        key: 'situacao',
        header: 'Situação',
        render: (row) => <Badge tone={row.baixo ? 'danger' : 'success'}>{row.baixo ? 'Estoque baixo' : 'OK'}</Badge>,
      },
      {
        key: 'acoes',
        header: 'Ações',
        render: () => (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled title="Disponível na conta real">
              <ArrowDownToLine className="h-4 w-4" /> Entrada
            </Button>
            <Button size="sm" disabled title="Disponível na conta real">
              <ArrowUpFromLine className="h-4 w-4" /> Saída
            </Button>
            <Button size="sm" variant="ghost" disabled title="Disponível na conta real">
              <Pencil className="h-4 w-4" /> Renomear
            </Button>
            <Button size="sm" variant="ghost" disabled title="Disponível na conta real">
              Desativar
            </Button>
          </div>
        ),
      },
    ];

    return (
      <section className="space-y-5">
        <Header
          action={
            <Button variant="primary" disabled title="Disponível na conta real">
              <Plus className="h-4 w-4" /> Novo produto
            </Button>
          }
        />

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Produtos de exemplo"
            value={estoqueDemo.length}
            note="Itens no estoque"
            icon={<Package className="h-[18px] w-[18px]" />}
            tone="info"
          />
          <StatCard
            label="Estoque baixo"
            value={baixoCount}
            note="Abaixo do mínimo"
            icon={<AlertTriangle className="h-[18px] w-[18px]" />}
            tone="warning"
          />
          <StatCard
            label="Em dia"
            value={estoqueDemo.length - baixoCount}
            note="Com saldo suficiente"
            icon={<CheckCircle2 className="h-[18px] w-[18px]" />}
            tone="success"
          />
        </div>

        <div>
          <div className="flex flex-wrap gap-[27px] border-b border-gray-200">
            {TAB_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled
                className={`relative min-h-[45px] pb-4 text-[11px] font-medium cursor-not-allowed ${
                  t.id === 'items' ? 'text-indigo-700' : 'text-gray-500'
                }`}
                title="Disponível na conta real"
              >
                {t.label}
                <span
                  className={`absolute bottom-0 left-0 right-0 h-[3px] ${t.id === 'items' ? 'bg-indigo-700' : 'bg-transparent'}`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-4">
            <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">{INFO_NOTE}</p>
            {estoqueDemo.length === 0 ? (
              <Card>
                <EmptyState
                  icon="package"
                  title="Nenhum item de estoque de exemplo"
                  description="Este setor não tem itens de estoque de exemplo."
                />
              </Card>
            ) : (
              <Table<EstoqueExemplo> columns={demoColumns} data={estoqueDemo} keyExtractor={(row) => row.item} />
            )}
            <p className="text-xs text-gray-500">
              Em uma conta real, o histórico de movimentos mostra aqui as entradas e saídas registradas.
            </p>
          </div>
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
  const zeroCount = (items || []).filter((i) => i.is_active && i.balance === 0).length;
  const moveItem = moveItemId ? itemById.get(moveItemId) ?? null : null;
  const editItem = editingId ? itemById.get(editingId) ?? null : null;

  const itemColumns: Column<StockItem>[] = [
    {
      key: 'name',
      header: 'Produto',
      render: (row) => <span className="font-semibold text-gray-900">{row.name}</span>,
    },
    {
      key: 'balance',
      header: 'Saldo',
      render: (row) => (
        <span className="font-semibold tabular-nums text-gray-900">{formatStockQuantity(row.balance, row.unit)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Situação',
      render: (row) =>
        !row.is_active ? (
          <Badge tone="muted">Desativado</Badge>
        ) : row.balance === 0 ? (
          <Badge tone="warning">Sem saldo</Badge>
        ) : (
          <Badge tone="success">Ativo</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Ações',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          {row.is_active && (
            <>
              <Button
                size="sm"
                className="!bg-emerald-50 !text-emerald-700 hover:!bg-emerald-100"
                onClick={() => openMove(row, 'in')}
              >
                <ArrowDownToLine className="h-4 w-4" /> Entrada
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={row.balance === 0}
                title={row.balance === 0 ? 'Sem saldo para retirar' : undefined}
                onClick={() => openMove(row, 'out')}
              >
                <ArrowUpFromLine className="h-4 w-4" /> Saída
              </Button>
            </>
          )}
          {canManage && (
            <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>
              <Pencil className="h-4 w-4" /> Renomear
            </Button>
          )}
          {canManage && (
            <Button
              size="sm"
              variant={row.is_active ? 'ghost' : 'primary'}
              disabled={busyId === row.id}
              onClick={() => void toggleActive(row)}
            >
              {row.is_active ? 'Desativar' : 'Reativar'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  const movementColumns: Column<StockMovement>[] = [
    {
      key: 'when',
      header: 'Data',
      render: (row) => <span className="whitespace-nowrap text-gray-600">{formatWhen(row.created_at)}</span>,
    },
    {
      key: 'product',
      header: 'Produto',
      render: (row) => {
        const item = itemById.get(row.item_id);
        return <span className="font-semibold text-gray-900">{item ? item.name : 'Produto'}</span>;
      },
    },
    {
      key: 'kind',
      header: 'Tipo',
      render: (row) => (
        <Badge tone={row.kind === 'in' ? 'success' : 'danger'}>{STOCK_KIND_LABELS[row.kind]}</Badge>
      ),
    },
    {
      key: 'quantity',
      header: 'Quantidade',
      render: (row) => {
        const item = itemById.get(row.item_id);
        return (
          <span
            className={`whitespace-nowrap font-semibold tabular-nums ${row.kind === 'in' ? 'text-emerald-700' : 'text-red-700'}`}
          >
            {row.kind === 'in' ? '+' : '−'} {item ? formatStockQuantity(row.quantity, item.unit) : row.quantity}
          </span>
        );
      },
    },
    {
      key: 'reason',
      header: 'Motivo',
      render: (row) => <span className="text-gray-600">{row.reason || '—'}</span>,
    },
  ];

  return (
    <section className="space-y-5">
      <Header
        action={
          canManage ? (
            <Button variant="primary" onClick={() => setShowNew((v) => !v)} aria-expanded={showNew}>
              <Plus className="h-4 w-4" /> Novo produto
            </Button>
          ) : undefined
        }
      />

      {error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {items && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Produtos cadastrados"
            value={items.length}
            note="Itens no estoque"
            icon={<Package className="h-[18px] w-[18px]" />}
            tone="info"
          />
          <StatCard
            label="Produtos ativos"
            value={activeCount}
            note="Recebem entradas e saídas"
            icon={<CheckCircle2 className="h-[18px] w-[18px]" />}
            tone="success"
          />
          <StatCard
            label="Sem saldo"
            value={zeroCount}
            note="Ativos com saldo zero"
            icon={<AlertTriangle className="h-[18px] w-[18px]" />}
            tone="warning"
          />
        </div>
      )}

      {canManage && showNew && (
        <Card className="!p-6">
          <form onSubmit={createItem}>
            <p className="mb-3 text-sm font-semibold text-gray-900">Novo produto</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Input
                  label="Nome do produto"
                  value={newName}
                  maxLength={NAME_MAX}
                  disabled={creating}
                  placeholder="Ex.: Farinha de trigo"
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="w-full sm:w-48">
                <Select
                  label="Unidade"
                  className="!appearance-auto !pr-3"
                  options={UNIT_OPTIONS}
                  value={newUnit}
                  disabled={creating}
                  onChange={(e) => setNewUnit(e.target.value as StockUnit)}
                />
              </div>
              <Button type="submit" variant="primary" isLoading={creating}>
                {creating ? null : <Plus className="h-4 w-4" />} Cadastrar
              </Button>
              <Button type="button" disabled={creating} onClick={() => setShowNew(false)}>
                Cancelar
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-gray-500">A unidade não pode ser trocada depois de cadastrado.</p>
          </form>
        </Card>
      )}

      <div>
        <Tabs items={TAB_LIST} activeId={tab} onChange={(id) => setTab(id as Tab)} ariaLabel="Seções do estoque" />

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-4 space-y-4">
          {tab === 'items' ? (
            <>
              <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">{INFO_NOTE}</p>

              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-[12rem] flex-1 [&>label]:block [&>label]:max-w-none">
                  <SearchInput placeholder="Buscar produto" value={search} maxLength={NAME_MAX} onChange={setSearch} />
                </div>
                <div className="w-full sm:w-56">
                  <Select
                    aria-label="Situação do produto"
                    className="!appearance-auto !pr-3"
                    options={STATUS_OPTIONS}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  />
                </div>
                {items && (
                  <span className="text-xs text-gray-500">
                    {visibleItems.length} {visibleItems.length === 1 ? 'registro' : 'registros'}
                  </span>
                )}
              </div>

              {loading && !items ? (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Loader2 className="h-4 w-4 animate-spin" /> Carregando estoque…
                </div>
              ) : items && items.length === 0 ? (
                <Card>
                  <EmptyState
                    icon="package"
                    title="Nenhum produto cadastrado ainda"
                    description={
                      canManage
                        ? 'Use o botão "Novo produto" para cadastrar o primeiro.'
                        : 'Peça a um administrador para cadastrar.'
                    }
                  />
                </Card>
              ) : items && visibleItems.length === 0 ? (
                <Card>
                  <EmptyState
                    icon="search"
                    title="Nenhum produto com esses filtros"
                    description="Mude a busca ou a situação para ver outros produtos."
                  />
                </Card>
              ) : items ? (
                <Table<StockItem> columns={itemColumns} data={visibleItems} keyExtractor={(row) => row.id} />
              ) : null}
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-full sm:w-72">
                  <Select
                    aria-label="Filtrar por produto"
                    className="!appearance-auto !pr-3"
                    options={[
                      { value: '', label: 'Todos os produtos' },
                      ...(items || []).map((i) => ({ value: i.id, label: i.name })),
                    ]}
                    value={filterItemId}
                    onChange={(e) => setFilterItemId(e.target.value)}
                  />
                </div>
                <span className="text-xs text-gray-500">Os 100 mais recentes, do mais novo para o mais antigo.</span>
              </div>

              {loading && !movements ? (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Loader2 className="h-4 w-4 animate-spin" /> Carregando histórico…
                </div>
              ) : movements && movements.length === 0 ? (
                <Card>
                  <EmptyState
                    icon="inbox"
                    title="Nenhum movimento registrado ainda"
                    description="As entradas e saídas aparecem aqui assim que forem lançadas."
                  />
                </Card>
              ) : movements ? (
                <Table<StockMovement> columns={movementColumns} data={movements} keyExtractor={(row) => row.id} />
              ) : null}
            </>
          )}
        </div>
      </div>

      {moveItem &&
        moveItem.is_active &&
        createPortal(
          <Modal
            isOpen
            onClose={() => setMoveItemId(null)}
            title={`${STOCK_KIND_LABELS[moveKind]} de ${moveItem.name}`}
            description={`Quantidade em ${moveItem.unit}. Saldo atual: ${formatStockQuantity(moveItem.balance, moveItem.unit)}.`}
          >
            <form onSubmit={(e) => void submitMove(e, moveItem)} className="space-y-4">
              {moveError && (
                <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {moveError}
                </p>
              )}
              <Input
                label="Quantidade"
                inputMode="numeric"
                value={moveQty}
                maxLength={10}
                placeholder="Ex.: 25"
                hint="Número inteiro, sem vírgula nem ponto."
                onChange={(e) => setMoveQty(e.target.value)}
              />
              <Input
                label="Motivo (opcional)"
                value={moveReason}
                maxLength={REASON_MAX}
                placeholder="Ex.: compra do fornecedor"
                onChange={(e) => setMoveReason(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" onClick={() => setMoveItemId(null)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" isLoading={busyId === moveItem.id}>
                  Registrar {moveKind === 'in' ? 'entrada' : 'saída'}
                </Button>
              </div>
            </form>
          </Modal>,
          document.body
        )}

      {editItem &&
        createPortal(
          <Modal
            isOpen
            onClose={() => setEditingId(null)}
            title="Renomear produto"
            description="A unidade não pode ser trocada depois de cadastrado."
          >
            <form onSubmit={(e) => void saveName(e, editItem)} className="space-y-4">
              {editError && (
                <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {editError}
                </p>
              )}
              <Input
                label="Novo nome do produto"
                value={editName}
                maxLength={NAME_MAX}
                onChange={(e) => setEditName(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" onClick={() => setEditingId(null)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" isLoading={busyId === editItem.id}>
                  Salvar
                </Button>
              </div>
            </form>
          </Modal>,
          document.body
        )}
    </section>
  );
}

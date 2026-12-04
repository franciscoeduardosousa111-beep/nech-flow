import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, ChevronLeft, ChevronRight, Clock, Loader2, Plus, Scale, Search, Shield } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { StatCard } from '../ui/StatCard';
import { fetchCompanyTimeZone } from '../agenda/appointmentsApi';
import { DEFAULT_TIME_ZONE, safeTimeZone, todayInZone } from '../../lib/zonedTime';
import {
  KIND_LABEL,
  FINANCIAL_STATUS_META,
  formatBRL,
  formatMonthLabel,
  monthBounds,
  shiftMonth,
  summarizeEntries,
} from '../../lib/financeFormat';
import type { CashRegisterSummary, FinancialEntry, FinancialKind, FinancialStatus } from '../../types';
import { CashFlowTable } from './CashFlowTable';
import { CashRegisterTab } from './CashRegisterTab';
import { fetchCashRegisters } from './cashApi';
import { EntryForm } from './EntryForm';
import { SalesGoalCard } from './SalesGoalCard';
import { TransactionsTab } from './TransactionsTab';
import {
  createFinancialEntryRequest,
  fetchFinancialEntries,
  updateFinancialEntryRequest,
  type FinancialWritePayload,
} from './financeApi';
import { buildSectorSample } from '../../demo/sampleData';

const inputClass =
  'rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

type Tab = 'flow' | 'cash' | 'transactions';

function Header({ action }: { action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-gray-500">Receitas e despesas da empresa em um só lugar</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">Financeiro</h2>
      </div>
      {action}
    </div>
  );
}

export function FinancePanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole, isDemoDiagnostico } = useSession();
  const { key: verticalKey } = useVertical();

  const canRead =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';
  const canWrite = currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech';

  // Demo data
  const demoData = isDemoDiagnostico ? buildSectorSample(verticalKey) : null;

  const [today, setToday] = useState<string | null>(null);
  const [zone, setZone] = useState<string>(DEFAULT_TIME_ZONE);
  const [openRegisters, setOpenRegisters] = useState<CashRegisterSummary[]>([]);
  const [closedRegisterIds, setClosedRegisterIds] = useState<string[]>([]);
  const [payNow, setPayNow] = useState(false);
  const [monthRef, setMonthRef] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('flow');
  const [items, setItems] = useState<FinancialEntry[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [kindFilter, setKindFilter] = useState<FinancialKind | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FinancialStatus | 'all'>('all');
  const [search, setSearch] = useState('');

  const [formKind, setFormKind] = useState<FinancialKind | null>(null);
  const [editing, setEditing] = useState<FinancialEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modo demo pós-diagnóstico: mostra dados de exemplo
  if (isDemoDiagnostico) {
    const financeiro = demoData?.financeiro;
    const totalEntradas = financeiro?.totalEntradas ?? 0;
    const totalSaidas = financeiro?.totalSaidas ?? 0;
    const saldo = financeiro?.saldo ?? 0;

    return (
      <section className="space-y-5">
        <Header
          action={
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-semibold text-gray-500 cursor-not-allowed"
                title="Disponível na conta real"
              >
                <Plus className="h-4 w-4" /> Novo recebimento
              </button>
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-semibold text-gray-500 cursor-not-allowed"
                title="Disponível na conta real"
              >
                <Plus className="h-4 w-4" /> Nova despesa
              </button>
            </div>
          }
        />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <StatCard
            label="Receitas pagas"
            value={formatBRL(totalEntradas)}
            note="Recebido no mês"
            icon={<ArrowUpCircle className="h-[18px] w-[18px]" />}
            tone="success"
          />
          <StatCard
            label="Despesas pagas"
            value={formatBRL(totalSaidas)}
            note="Pago no mês"
            icon={<ArrowDownCircle className="h-[18px] w-[18px]" />}
            tone="danger"
          />
          <StatCard
            label="Saldo do mês"
            value={formatBRL(saldo)}
            note="Receitas pagas − despesas pagas"
            icon={<Scale className="h-[18px] w-[18px]" />}
            tone="brand"
          />
          <StatCard
            label="Ainda previsto"
            value={formatBRL(0)}
            note="A receber 0 · a pagar 0"
            icon={<Clock className="h-[18px] w-[18px]" />}
            tone="warning"
          />
        </div>

        <div className="rounded-3xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-wrap gap-1 border-b border-gray-200 px-4">
            {(
              [
                ['flow', 'Fluxo de caixa'],
                ['cash', 'Fechamento de caixa'],
                ['transactions', 'Transações'],
              ] as [Tab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                disabled
                className={`border-b-2 px-4 py-3 text-sm font-semibold ${
                  tab === key
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-gray-500'
                }`}
                title="Disponível na conta real"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-4">
            <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4">
              <div className="relative min-w-[12rem] flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <input
                  className={`${inputClass} w-full pl-9`}
                  placeholder="Buscar por descrição, categoria ou cliente"
                  value={search}
                  maxLength={80}
                  onChange={(e) => setSearch(e.target.value)}
                  disabled
                />
              </div>
              <select
                className={inputClass}
                aria-label="Tipo"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as FinancialKind | 'all')}
                disabled
              >
                <option value="all">Receitas e despesas</option>
                <option value="income">{KIND_LABEL.income}s</option>
                <option value="expense">{KIND_LABEL.expense}s</option>
              </select>
              <select
                className={inputClass}
                aria-label="Situação"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as FinancialStatus | 'all')}
                disabled
              >
                <option value="all">Todas as situações</option>
                {(['planned', 'paid', 'cancelled'] as FinancialStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {FINANCIAL_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>

            {financeiro && (
              <div className="space-y-4 mt-4">
                <h3 className="text-sm font-semibold text-gray-900">Receitas de exemplo</h3>
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2">
                  {financeiro.entradas.map((e, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700">{e.descricao}</span>
                      <span className="font-semibold text-emerald-700">+{formatBRL(e.valorCentavos)}</span>
                    </div>
                  ))}
                </div>

                <h3 className="text-sm font-semibold text-gray-900">Despesas de exemplo</h3>
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2">
                  {financeiro.saidas.map((e, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700">{e.descricao}</span>
                      <span className="font-semibold text-rose-700">−{formatBRL(e.valorCentavos)}</span>
                    </div>
                  ))}
                </div>

                <h3 className="text-sm font-semibold text-gray-900">Estoque de exemplo</h3>
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-2">
                  {financeiro.estoque.map((e, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700">{e.item} — {e.quantidade} {e.unidade}</span>
                      <span className={e.baixo ? 'font-semibold text-rose-700' : 'font-semibold text-emerald-700'}>
                        {e.baixo ? 'Estoque baixo' : 'OK'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // O "hoje" e o mês inicial dependem do fuso da empresa.
  useEffect(() => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !canRead) {
      setToday(null);
      setMonthRef(null);
      return;
    }
    let cancelled = false;
    const apply = (zoneName: string) => {
      setZone(zoneName);
      const t = todayInZone(zoneName);
      setToday(t);
      setMonthRef((m) => m ?? monthBounds(t).from);
    };
    fetchCompanyTimeZone(authAccessToken, activeCompanyId)
      .then((zone) => !cancelled && apply(safeTimeZone(zone)))
      .catch(() => !cancelled && apply(DEFAULT_TIME_ZONE));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, canRead]);

  useEffect(() => {
    if (!authAccessToken || !activeCompanyId || !monthRef) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchFinancialEntries(authAccessToken, activeCompanyId, monthBounds(monthRef))
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setTruncated(data.truncated);
        setClosedRegisterIds(data.closed_register_ids ?? []);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setItems([]);
        setTruncated(false);
        setClosedRegisterIds([]);
        setError(err?.message || 'Não foi possível carregar o financeiro.');
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [authAccessToken, activeCompanyId, monthRef, reloadKey]);

  // Caixas abertos: alimentam o campo "Caixa" do lançamento, o botão ✓ e a contagem da aba.
  useEffect(() => {
    if (!authAccessToken || !activeCompanyId || !canRead || !isAuthenticatedWorkspace) {
      setOpenRegisters([]);
      return;
    }
    let cancelled = false;
    fetchCashRegisters(authAccessToken, activeCompanyId, 'open')
      .then((data) => !cancelled && setOpenRegisters(data.items))
      .catch(() => !cancelled && setOpenRegisters([]));
    return () => {
      cancelled = true;
    };
  }, [authAccessToken, activeCompanyId, canRead, isAuthenticatedWorkspace, reloadKey]);

  const closedSet = useMemo(() => new Set(closedRegisterIds), [closedRegisterIds]);

  const totals = useMemo(() => summarizeEntries(items), [items]);

  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return items.filter((e) => {
      if (kindFilter !== 'all' && e.kind !== kindFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (!term) return true;
      return [e.description, e.category ?? '', e.customer?.name ?? '']
        .join(' ')
        .toLocaleLowerCase('pt-BR')
        .includes(term);
    });
  }, [items, kindFilter, statusFilter, search]);

  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-5">
        <Header />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para registrar e ver o financeiro real.
        </div>
      </section>
    );
  }

  if (!canRead) {
    return (
      <section className="space-y-5">
        <Header />
        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
          Seu perfil não tem acesso ao financeiro. Peça a um administrador da empresa se precisar consultar.
        </div>
      </section>
    );
  }

  const closeForm = () => {
    setFormKind(null);
    setEditing(null);
    setPayNow(false);
    setFormError(null);
  };

  const saveEntry = async (payload: FinancialWritePayload) => {
    if (!authAccessToken || !activeCompanyId) return;
    setSaving(true);
    setFormError(null);
    try {
      if (editing) await updateFinancialEntryRequest(authAccessToken, activeCompanyId, editing.id, payload);
      else await createFinancialEntryRequest(authAccessToken, activeCompanyId, payload);
      closeForm();
      setReloadKey((k) => k + 1);
    } catch (err: any) {
      setFormError(err?.message || 'Não foi possível salvar o lançamento.');
    } finally {
      setSaving(false);
    }
  };

  const quickUpdate = async (entry: FinancialEntry, payload: FinancialWritePayload) => {
    if (!authAccessToken || !activeCompanyId) return;
    setBusyId(entry.id);
    setError(null);
    try {
      await updateFinancialEntryRequest(authAccessToken, activeCompanyId, entry.id, payload);
      setReloadKey((k) => k + 1);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível atualizar o lançamento.');
    } finally {
      setBusyId(null);
    }
  };

  // ✓ Marcar como pago hoje. Em dinheiro: com um caixa aberto liga sozinho; com vários, pede a escolha.
  const payEntry = (entry: FinancialEntry) => {
    if (!today) return;
    if (entry.payment_method === 'cash' && openRegisters.length === 1) {
      void quickUpdate(entry, { status: 'paid', paid_at: today, cash_register_id: openRegisters[0].id });
      return;
    }
    if (entry.payment_method === 'cash' && openRegisters.length > 1) {
      setFormKind(null);
      setFormError(null);
      setPayNow(true);
      setEditing(entry);
      return;
    }
    void quickUpdate(entry, { status: 'paid', paid_at: today });
  };

  const formOpen = (formKind !== null || editing !== null) && today && authAccessToken && activeCompanyId;
  const monthLabel = monthRef ? formatMonthLabel(monthRef) : '';

  return (
    <section className="space-y-5">
      <Header
        action={
          canWrite && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setFormError(null);
                  setFormKind('income');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" /> Novo recebimento
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setFormError(null);
                  setFormKind('expense');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                <Plus className="h-4 w-4" /> Nova despesa
              </button>
            </div>
          )
        }
      />

      {!canWrite && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
          Seu perfil pode consultar o financeiro, mas só administradores registram e alteram lançamentos.
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {formOpen && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 font-display text-lg font-bold text-gray-900">
            {editing ? (payNow ? 'Marcar como pago' : 'Editar lançamento') : formKind === 'income' ? 'Novo recebimento' : 'Nova despesa'}
          </h3>
          {formError && (
            <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {formError}
            </div>
          )}
          <EntryForm
            key={`${editing?.id ?? formKind}-${payNow ? 'pay' : 'edit'}`}
            initial={editing}
            startPaid={payNow}
            openRegisters={openRegisters}
            initialKind={formKind ?? 'income'}
            today={today}
            token={authAccessToken}
            companyId={activeCompanyId}
            saving={saving}
            onCancel={closeForm}
            onValidationError={setFormError}
            onSubmit={saveEntry}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-2xl border border-gray-200 bg-white p-1">
          <button
            type="button"
            aria-label="Mês anterior"
            disabled={!monthRef}
            onClick={() => monthRef && setMonthRef(shiftMonth(monthRef, -1))}
            className="rounded-xl p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[10rem] text-center text-sm font-semibold capitalize text-gray-900">{monthLabel}</span>
          <button
            type="button"
            aria-label="Próximo mês"
            disabled={!monthRef}
            onClick={() => monthRef && setMonthRef(shiftMonth(monthRef, 1))}
            className="rounded-xl p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          disabled={!today}
          onClick={() => today && setMonthRef(monthBounds(today).from)}
          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Este mês
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Receitas pagas"
          value={formatBRL(totals.incomePaid)}
          note="Recebido no mês"
          icon={<ArrowUpCircle className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Despesas pagas"
          value={formatBRL(totals.expensePaid)}
          note="Pago no mês"
          icon={<ArrowDownCircle className="h-4 w-4" />}
          tone="danger"
        />
        <StatCard
          label="Saldo do mês"
          value={formatBRL(totals.balancePaid)}
          note="Receitas pagas − despesas pagas"
          icon={<Scale className="h-4 w-4" />}
          tone="brand"
        />
        <StatCard
          label="Ainda previsto"
          value={formatBRL(totals.incomePlanned - totals.expensePlanned)}
          note={`A receber ${formatBRL(totals.incomePlanned)} · a pagar ${formatBRL(totals.expensePlanned)}`}
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      {monthRef && authAccessToken && activeCompanyId && (
        <SalesGoalCard
          token={authAccessToken}
          companyId={activeCompanyId}
          month={monthRef}
          canWrite={canWrite}
          reloadKey={reloadKey}
        />
      )}

      {truncated && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Este mês tem mais lançamentos do que a lista comporta. Os totais acima estão incompletos.
        </div>
      )}

      <div className="rounded-3xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-1 border-b border-gray-200 px-4">
          {(
            [
              ['flow', 'Fluxo de caixa'],
              ['cash', 'Fechamento de caixa'],
              ['transactions', 'Transações'],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`border-b-2 px-4 py-3 text-sm font-semibold ${
                tab === key
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'cash' && authAccessToken && activeCompanyId ? (
          <CashRegisterTab
            token={authAccessToken}
            companyId={activeCompanyId}
            canWrite={canWrite}
            zone={zone}
            reloadKey={reloadKey}
            openCount={openRegisters.length}
            onChanged={() => setReloadKey((k) => k + 1)}
          />
        ) : loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-6 py-14 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </div>
        ) : tab === 'flow' ? (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-4">
              <div className="relative min-w-[12rem] flex-1">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <input
                  className={`${inputClass} w-full pl-9`}
                  placeholder="Buscar por descrição, categoria ou cliente"
                  value={search}
                  maxLength={80}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className={inputClass}
                aria-label="Tipo"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as FinancialKind | 'all')}
              >
                <option value="all">Receitas e despesas</option>
                <option value="income">{KIND_LABEL.income}s</option>
                <option value="expense">{KIND_LABEL.expense}s</option>
              </select>
              <select
                className={inputClass}
                aria-label="Situação"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as FinancialStatus | 'all')}
              >
                <option value="all">Todas as situações</option>
                {(['planned', 'paid', 'cancelled'] as FinancialStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {FINANCIAL_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>
            <CashFlowTable
              items={visible}
              hasAnyInPeriod={items.length > 0}
              canWrite={canWrite}
              busyId={busyId}
              closedRegisterIds={closedSet}
              onPay={payEntry}
              onCancelEntry={(e) => {
                if (window.confirm('Cancelar este lançamento? Ele deixa de entrar nos totais.')) {
                  void quickUpdate(e, { status: 'cancelled' });
                }
              }}
              onEdit={(e) => {
                setFormKind(null);
                setFormError(null);
                setPayNow(false);
                setEditing(e);
              }}
            />
          </>
        ) : (
          <TransactionsTab items={items} />
        )}
      </div>

      <p className="text-[11px] text-gray-500">
        Lançamentos pagos aparecem no dia do pagamento; os demais, no vencimento. Valores cancelados não entram nos totais.
      </p>
    </section>
  );
}

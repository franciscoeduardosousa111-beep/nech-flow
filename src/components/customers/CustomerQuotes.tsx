import { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Badge, type BadgeTone } from '../ui/custom/Badge';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { Input } from '../ui/custom/Input';
import { Select } from '../ui/custom/Select';
import { quotesApi } from '../../lib/quotesApi';
import type { Quote, QuoteItem, QuoteStatus } from '../../lib/quoteTypes';
import { useVertical } from '../../hooks/useVertical';
import { RegionMap } from '../regions/RegionMap';
import { describeRegions } from '../../lib/regionMaps';
import { effectivePriceCents } from '../../lib/catalogFormat';
import { centsToInput, parseMoneyAllowZero } from '../../lib/financeFormat';
import type { CatalogItem } from '../../lib/catalogTypes';
import { fetchCatalogItems, fetchCustomerPriceTable, fetchPriceTablePrices } from '../settings/catalogApi';

type Props = {
  authToken: string;
  companyId: string;
  customerId: string;
  readOnly?: boolean;
};

const STATUS_LABEL: Record<QuoteStatus, string> = {
  open: 'Em aberto',
  approved: 'Aprovado',
  rejected: 'Reprovado',
};

const STATUS_TONE: Record<QuoteStatus, BadgeTone> = {
  open: 'warning',
  approved: 'success',
  rejected: 'danger',
};

const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function CustomerQuotes({ authToken, companyId, customerId, readOnly }: Props) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    description: '',
    responsible: '',
    quote_date: new Date().toISOString().slice(0, 10),
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    setErr(null);
    try {
      setQuotes(await quotesApi.list(authToken, companyId, customerId));
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao carregar');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, customerId, authToken]);

  const criar = async () => {
    if (!form.description.trim()) {
      setErr('Descrição obrigatória');
      return;
    }
    try {
      await quotesApi.create(authToken, companyId, customerId, {
        description: form.description.trim(),
        responsible: form.responsible.trim() || null,
        quote_date: form.quote_date,
      });
      setForm({ description: '', responsible: '', quote_date: new Date().toISOString().slice(0, 10) });
      await reload();
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao criar');
    }
  };

  const mudarStatus = async (q: Quote, status: QuoteStatus) => {
    try {
      await quotesApi.updateStatus(authToken, companyId, q.id, status);
      await reload();
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao mudar status');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando orçamentos…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {err && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}

      {!readOnly && (
        <Card className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <Input
              label="Descrição"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <Input
            label="Responsável"
            value={form.responsible}
            onChange={(e) => setForm({ ...form, responsible: e.target.value })}
          />
          <Input
            label="Data"
            type="date"
            value={form.quote_date}
            onChange={(e) => setForm({ ...form, quote_date: e.target.value })}
          />
          <div className="flex justify-end md:col-span-4">
            <Button variant="primary" onClick={criar}>
              <Plus className="h-4 w-4" /> Novo orçamento
            </Button>
          </div>
        </Card>
      )}

      {quotes.length === 0 && (
        <Card>
          <EmptyState icon="file-text" title="Nenhum orçamento ainda." />
        </Card>
      )}

      <ul className="space-y-3">
        {quotes.map((q) => (
          <li key={q.id}>
            <Card className="!p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-gray-900 [overflow-wrap:anywhere]">{q.description}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <Badge tone={STATUS_TONE[q.status]}>{STATUS_LABEL[q.status]}</Badge>
                    <span>{q.quote_date}</span>
                    <strong className="text-gray-900">{brl(q.total_cents)}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {q.status === 'open' && !readOnly && (
                    <>
                      <Button size="sm" variant="primary" onClick={() => mudarStatus(q, 'approved')}>
                        Aprovar
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => mudarStatus(q, 'rejected')}>
                        Reprovar
                      </Button>
                    </>
                  )}
                  {q.status !== 'open' && !readOnly && (
                    <Button size="sm" onClick={() => mudarStatus(q, 'open')}>
                      Reabrir
                    </Button>
                  )}
                  <Button size="sm" aria-expanded={openId === q.id} onClick={() => setOpenId(openId === q.id ? null : q.id)}>
                    {openId === q.id ? 'Fechar' : 'Itens'}
                  </Button>
                </div>
              </div>
              {openId === q.id && (
                <QuoteItems
                  authToken={authToken}
                  companyId={companyId}
                  quote={q}
                  readOnly={readOnly || q.status !== 'open'}
                  onChange={reload}
                />
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function QuoteItems({
  authToken,
  companyId,
  quote,
  readOnly,
  onChange,
}: {
  authToken: string;
  companyId: string;
  quote: Quote;
  readOnly?: boolean;
  onChange: () => Promise<void>;
}) {
  const { data: vertical } = useVertical();
  const mapKind = vertical.mapaRegioes;
  const usesMap = mapKind !== 'nenhum';

  const [items, setItems] = useState<QuoteItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  // Preço de cada item na tabela de preço do cliente (se ele tiver uma). Item fora do mapa = preço base.
  const [tablePrices, setTablePrices] = useState<Record<string, number | null>>({});
  const [form, setForm] = useState({
    catalog_item_id: '',
    description: '',
    quantity: 1,
    price: '',
    cost: '',
    regions: [] as string[],
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      setItems(await quotesApi.listItems(authToken, companyId, quote.id));
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao carregar itens');
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote.id]);

  // Catálogo e tabela de preço do cliente: só ajudam a preencher. Se falharem, o item continua podendo ser digitado.
  useEffect(() => {
    if (readOnly) return;
    let cancelled = false;
    (async () => {
      try {
        const [cat, customerTable] = await Promise.all([
          fetchCatalogItems(authToken, companyId),
          fetchCustomerPriceTable(authToken, companyId, quote.customer_id),
        ]);
        let prices: Record<string, number | null> = {};
        if (customerTable.price_table_id) {
          const rows = await fetchPriceTablePrices(authToken, companyId, customerTable.price_table_id);
          prices = Object.fromEntries(rows.rows.map((r) => [r.item_id, r.price_cents]));
        }
        if (!cancelled) {
          setCatalog(cat.items.filter((i) => i.is_active));
          setTablePrices(prices);
        }
      } catch {
        if (!cancelled) {
          setCatalog([]);
          setTablePrices({});
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authToken, companyId, quote.customer_id, readOnly]);

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + i.quantity * i.unit_price_cents, 0),
    [items],
  );

  const pickCatalog = (id: string) => {
    if (!id) {
      setForm((f) => ({ ...f, catalog_item_id: '' }));
      return;
    }
    const item = catalog.find((c) => c.id === id);
    if (!item) return;
    setForm((f) => ({
      ...f,
      catalog_item_id: item.id,
      description: item.name,
      price: centsToInput(effectivePriceCents(item.base_price_cents, tablePrices[item.id])),
      cost: centsToInput(item.cost_cents),
    }));
  };

  const add = async () => {
    setErr(null);
    if (!form.description.trim()) {
      setErr('Descrição do item obrigatória');
      return;
    }
    const price = parseMoneyAllowZero(form.price);
    if (price === null) {
      setErr('Informe um valor válido, por exemplo 80,00.');
      return;
    }
    const cost = form.cost.trim() === '' ? 0 : parseMoneyAllowZero(form.cost);
    if (cost === null) {
      setErr('Informe um custo válido, por exemplo 25,00, ou deixe em branco.');
      return;
    }
    setBusy(true);
    try {
      await quotesApi.addItem(authToken, companyId, quote.id, {
        description: form.description.trim(),
        catalog_item_id: form.catalog_item_id || null,
        quantity: form.quantity,
        unit_price_cents: price,
        cost_cents: cost,
        regions: form.regions,
      });
      setForm({ catalog_item_id: '', description: '', quantity: 1, price: '', cost: '', regions: [] });
      await load();
      await onChange();
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao adicionar');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await quotesApi.removeItem(authToken, companyId, quote.id, id);
      await load();
      await onChange();
    } catch (e: any) {
      setErr(e?.message ?? 'Falha ao remover');
    }
  };

  return (
    <div className="mt-4 space-y-3 border-t border-gray-100 pt-4">
      {err && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {err}
        </div>
      )}
      {/* Rola para o lado no celular, sem empurrar a tela */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500">
              <th className="pb-2 font-medium">Descrição</th>
              <th className="pb-2 pr-3 font-medium">Qtd</th>
              <th className="pb-2 pr-3 font-medium">Unitário</th>
              <th className="pb-2 pr-3 font-medium">Subtotal</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => {
              const regionsText = describeRegions(i.regions ?? []);
              return (
                <tr key={i.id} className="border-t border-gray-100 align-top">
                  <td className="py-2 pr-3 text-gray-900">
                    {i.description}
                    {regionsText && <div className="text-xs text-indigo-700">{regionsText}</div>}
                  </td>
                  <td className="py-2 pr-3">{i.quantity}</td>
                  <td className="whitespace-nowrap py-2 pr-3">{brl(i.unit_price_cents)}</td>
                  <td className="whitespace-nowrap py-2 pr-3">{brl(i.quantity * i.unit_price_cents)}</td>
                  <td className="py-2 text-right">
                    {!readOnly && (
                      <button type="button" onClick={() => remove(i.id)} className="text-xs font-semibold text-red-600 hover:underline">
                        remover
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="py-3 text-xs text-gray-500">
                  Nenhum item.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t border-gray-200">
              <td colSpan={3} className="pr-3 pt-2 text-right text-xs text-gray-500">
                Total
              </td>
              <td className="whitespace-nowrap pt-2 font-semibold text-gray-900">{brl(subtotal)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {!readOnly && (
        <div className="space-y-3 pt-2">
          {catalog.length > 0 && (
            <Select
              label="Escolher do catálogo"
              className="!appearance-auto !pr-3"
              value={form.catalog_item_id}
              onChange={(e) => pickCatalog(e.target.value)}
              options={[
                { value: '', label: 'Item avulso (digitar)' },
                ...catalog.map((c) => ({
                  value: c.id,
                  label: `${c.name} — ${brl(effectivePriceCents(c.base_price_cents, tablePrices[c.id]))}`,
                })),
              ]}
            />
          )}

          <div className="grid gap-3 md:grid-cols-6">
            <div className="md:col-span-3">
              <Input
                label="Item (descrição)"
                maxLength={200}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <Input
              label="Quantidade"
              type="number"
              min={1}
              max={999}
              value={String(form.quantity)}
              onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
            />
            <Input
              label="Valor (R$)"
              inputMode="decimal"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <Input
              label="Custo (R$)"
              inputMode="decimal"
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value })}
            />
          </div>

          {usesMap && (
            <RegionMap
              kind={mapKind}
              selected={form.regions}
              onChange={(regions) => setForm((f) => ({ ...f, regions }))}
            />
          )}

          <Button variant="primary" className="w-full" isLoading={busy} onClick={add}>
            {busy ? 'Adicionando…' : 'Adicionar item'}
          </Button>
        </div>
      )}
    </div>
  );
}

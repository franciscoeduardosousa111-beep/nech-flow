import { useEffect, useMemo, useState } from 'react';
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

  if (loading) return <div className="p-4 text-sm text-slate-500">Carregando orçamentos…</div>;

  return (
    <div className="space-y-4">
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">{err}</div>}

      {!readOnly && (
        <div className="grid gap-2 rounded border border-slate-200 p-3 md:grid-cols-4">
          <input
            className="rounded border p-2 md:col-span-2"
            placeholder="Descrição"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <input
            className="rounded border p-2"
            placeholder="Responsável"
            value={form.responsible}
            onChange={(e) => setForm({ ...form, responsible: e.target.value })}
          />
          <input
            type="date"
            className="rounded border p-2"
            value={form.quote_date}
            onChange={(e) => setForm({ ...form, quote_date: e.target.value })}
          />
          <button
            onClick={criar}
            className="md:col-span-4 rounded bg-slate-900 px-3 py-2 text-white"
          >
            Novo orçamento
          </button>
        </div>
      )}

      {quotes.length === 0 && <div className="p-4 text-sm text-slate-500">Nenhum orçamento ainda.</div>}

      <ul className="space-y-2">
        {quotes.map((q) => (
          <li key={q.id} className="rounded border border-slate-200 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-medium">{q.description}</div>
                <div className="text-xs text-slate-500">
                  {q.quote_date} · {STATUS_LABEL[q.status]} · {brl(q.total_cents)}
                </div>
              </div>
              <div className="flex gap-2">
                {q.status === 'open' && !readOnly && (
                  <>
                    <button
                      className="rounded bg-emerald-600 px-2 py-1 text-xs text-white"
                      onClick={() => mudarStatus(q, 'approved')}
                    >
                      Aprovar
                    </button>
                    <button
                      className="rounded bg-rose-600 px-2 py-1 text-xs text-white"
                      onClick={() => mudarStatus(q, 'rejected')}
                    >
                      Reprovar
                    </button>
                  </>
                )}
                {q.status !== 'open' && !readOnly && (
                  <button
                    className="rounded bg-slate-600 px-2 py-1 text-xs text-white"
                    onClick={() => mudarStatus(q, 'open')}
                  >
                    Reabrir
                  </button>
                )}
                <button
                  className="rounded border px-2 py-1 text-xs"
                  onClick={() => setOpenId(openId === q.id ? null : q.id)}
                >
                  {openId === q.id ? 'Fechar' : 'Itens'}
                </button>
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
    <div className="mt-3 space-y-2 border-t pt-3">
      {err && <div className="rounded border border-red-300 bg-red-50 p-2 text-xs text-red-700">{err}</div>}
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500">
            <th>Descrição</th>
            <th>Qtd</th>
            <th>Unitário</th>
            <th>Subtotal</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const regionsText = describeRegions(i.regions ?? []);
            return (
              <tr key={i.id} className="border-t align-top">
                <td className="py-1">
                  {i.description}
                  {regionsText && <div className="text-xs text-indigo-700">{regionsText}</div>}
                </td>
                <td>{i.quantity}</td>
                <td>{brl(i.unit_price_cents)}</td>
                <td>{brl(i.quantity * i.unit_price_cents)}</td>
                <td>
                  {!readOnly && (
                    <button onClick={() => remove(i.id)} className="text-xs text-rose-600">
                      remover
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
          {items.length === 0 && (
            <tr>
              <td colSpan={5} className="py-2 text-xs text-slate-500">
                Nenhum item.
              </td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} className="pt-2 text-right text-xs">
              Total
            </td>
            <td className="pt-2 font-medium">{brl(subtotal)}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>

      {!readOnly && (
        <div className="space-y-3 pt-2">
          {catalog.length > 0 && (
            <label className="block text-xs font-semibold text-slate-600">
              Escolher do catálogo
              <select
                className="mt-1 w-full rounded border p-2 text-sm font-normal"
                value={form.catalog_item_id}
                onChange={(e) => pickCatalog(e.target.value)}
              >
                <option value="">Item avulso (digitar)</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {brl(effectivePriceCents(c.base_price_cents, tablePrices[c.id]))}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid gap-2 md:grid-cols-6">
            <input
              className="rounded border p-2 md:col-span-3"
              placeholder="Item (descrição)"
              maxLength={200}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <input
              type="number"
              min={1}
              max={999}
              aria-label="Quantidade"
              className="rounded border p-2"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
            />
            <input
              className="rounded border p-2"
              inputMode="decimal"
              placeholder="Valor (R$)"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <input
              className="rounded border p-2"
              inputMode="decimal"
              placeholder="Custo (R$)"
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

          <button
            disabled={busy}
            onClick={add}
            className="w-full rounded bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
          >
            {busy ? 'Adicionando…' : 'Adicionar item'}
          </button>
        </div>
      )}
    </div>
  );
}

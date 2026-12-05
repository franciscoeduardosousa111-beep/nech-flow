import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { Select } from '../ui/custom/Select';
import type { PriceTable } from '../../lib/catalogTypes';
import {
  fetchCustomerPriceTable,
  fetchPriceTables,
  setCustomerPriceTableRequest,
} from '../settings/catalogApi';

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
    <Card className="space-y-3">
      <div>
        <h3 className="font-display text-base font-semibold text-gray-900">Tabela de preço</h3>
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
          <div className="min-w-0 flex-1">
            {/* !appearance-auto mantém a setinha da lista, que o tema esconde */}
            <Select
              aria-label="Tabela de preço do cliente"
              className="!appearance-auto !pr-3 disabled:!opacity-100 disabled:!bg-gray-100"
              value={value}
              disabled={disabled || saving}
              onChange={(e) => {
                setValue(e.target.value);
                setDone(false);
              }}
              options={[
                { value: '', label: 'Padrão (preço base)' },
                ...options.map((t) => ({ value: t.id, label: t.is_active ? t.name : `${t.name} (desativada)` })),
              ]}
            />
          </div>
          <Button
            variant="primary"
            className="shrink-0"
            isLoading={saving}
            disabled={disabled || !dirty}
            onClick={() => void save()}
          >
            {saving ? 'Salvando…' : 'Salvar tabela'}
          </Button>
        </div>
      )}
    </Card>
  );
}

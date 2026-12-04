import React, { useState } from 'react';
import {
  Users,
  Flame,
  Snowflake,
  Sun,
  Rocket,
  PhoneCall,
  Download,
  Trash2,
  CheckCircle2,
  Clock,
  ArrowRight,
  ExternalLink,
  Plus,
  Search,
  Filter,
  DollarSign
} from 'lucide-react';
import { LeadItem, LeadTemperature, BusinessConfig } from '../types';
import { Avatar } from './ui/Avatar';
import { buildLeadWhatsAppLink } from '../lib/leadWhatsApp';

const formatMoney = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

interface LeadPipelineProps {
  leads: LeadItem[];
  businessConfig: BusinessConfig;
  onUpdateLead: (lead: LeadItem) => void;
  onDeleteLead: (leadId: string) => void;
  onAddSampleLeads: () => void;
  onMoveLead: (lead: LeadItem, temperatura: LeadTemperature) => Promise<boolean>;
  isReadOnlyRole?: boolean;
  isDemoDiagnostico?: boolean;
}

export function LeadPipeline({
  leads,
  businessConfig,
  onUpdateLead,
  onDeleteLead,
  onAddSampleLeads,
  onMoveLead,
  isReadOnlyRole = false,
  isDemoDiagnostico = false,
}: LeadPipelineProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLead, setSelectedLead] = useState<LeadItem | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const moveLead = async (leadId: string, temperatura: LeadTemperature) => {
    if (isReadOnlyRole) return;
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.temperatura === temperatura) return;
    setMoveError(null);
    const ok = await onMoveLead(lead, temperatura);
    if (!ok) {
      setMoveError('Não foi possível mover o lead. Tente de novo.');
      return;
    }
    setSelectedLead((current) => (current && current.id === leadId ? { ...current, temperatura } : current));
  };

  const filteredLeads = leads.filter(
    (l) =>
      l.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.telefone && l.telefone.includes(searchTerm)) ||
      (l.produtoInteresse && l.produtoInteresse.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const columns: Array<{
    id: LeadTemperature | 'HUMANO';
    title: string;
    icon: any;
    color: string;
    border: string;
    bgHeader: string;
  }> = [
    {
      id: 'FRIO',
      title: 'Leads Frios (Curiosidade)',
      icon: Snowflake,
      color: 'text-sky-700',
      border: 'border-sky-200',
      bgHeader: 'bg-sky-50/80 border-b border-sky-100',
    },
    {
      id: 'MORNO',
      title: 'Leads Mornos (Interesse)',
      icon: Sun,
      color: 'text-amber-700',
      border: 'border-amber-200',
      bgHeader: 'bg-amber-50/80 border-b border-amber-100',
    },
    {
      id: 'QUENTE',
      title: 'Leads Quentes (Cotação)',
      icon: Flame,
      color: 'text-rose-700',
      border: 'border-rose-200',
      bgHeader: 'bg-rose-50/80 border-b border-rose-100',
    },
    {
      id: 'PRONTO',
      title: 'Prontos para Comprar',
      icon: Rocket,
      color: 'text-emerald-700',
      border: 'border-emerald-200',
      bgHeader: 'bg-emerald-50/80 border-b border-emerald-100',
    },
  ];

  const exportLeadsCsv = () => {
    if (leads.length === 0) return alert('Nenhum lead para exportar.');
    const headers = ['ID', 'Nome', 'Telefone', 'Email', 'Produto de Interesse', 'Temperatura', 'Intenção', 'Status', 'Data'];
    const rows = leads.map((l) => [
      l.id,
      `"${l.nome}"`,
      `"${l.telefone || ''}"`,
      `"${l.email || ''}"`,
      `"${l.produtoInteresse || ''}"`,
      l.temperatura,
      l.intencao,
      l.status,
      l.dataCriacao,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `leads_${businessConfig.nomeEmpresa.toLowerCase().replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-5">
      {/* Top Header & Metrics */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-gray-500">Cada oportunidade, no seu tempo</p>
          <h2 className="font-display text-3xl font-bold text-gray-900">Vendas</h2>
          <p className="mt-1 text-xs text-gray-500">
            Acompanhe a temperatura de compra e feche vendas diretamente no WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isReadOnlyRole && (
            <button
              onClick={onAddSampleLeads}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold flex items-center gap-1.5 border border-gray-200 transition-colors"
            >
              <Plus className="w-4 h-4" /> Adicionar Leads Demo
            </button>
          )}
          <button
            onClick={exportLeadsCsv}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" /> Exportar CSV
          </button>
        </div>
      </div>

      {/* Search and Summary Counters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome, telefone ou produto..."
            className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-600"
          />
        </div>

        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span>Total de Leads: <strong className="text-gray-900">{leads.length}</strong></span>
          <span>•</span>
          <span className="text-rose-600">Quentes/Prontos: <strong className="text-gray-900">{leads.filter((l) => l.temperatura === 'QUENTE' || l.temperatura === 'PRONTO').length}</strong></span>
        </div>
      </div>

      {moveError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {moveError}
        </div>
      )}

      {/* Kanban Board Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {columns.map((col) => {
          const Icon = col.icon;
          const colLeads = filteredLeads.filter((l) => l.temperatura === col.id);
          const colTotal = colLeads.reduce((sum, l) => sum + (l.valorEstimado || 0), 0);

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                if (isReadOnlyRole) return;
                e.preventDefault();
                setDragOverColumn(col.id);
              }}
              onDragLeave={(e) => {
                // Ignora a saída quando o cursor só passou para um elemento dentro da própria coluna
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOverColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverColumn(null);
                void moveLead(e.dataTransfer.getData('text/plain'), col.id as LeadTemperature);
              }}
              className={`bg-white border rounded-3xl overflow-hidden shadow-sm flex flex-col min-h-[420px] ${
                dragOverColumn === col.id ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-gray-200'
              }`}
            >
              {/* Column Header */}
              <div className={`p-4 ${col.bgHeader} flex items-center justify-between`}>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80">
                    <Icon className={`w-4 h-4 ${col.color}`} />
                  </span>
                  <div>
                    <h4 className="font-display font-bold text-gray-900 text-sm">{col.title}</h4>
                    {colTotal > 0 && <p className="text-[11px] font-semibold text-gray-600">{formatMoney(colTotal)}</p>}
                  </div>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white text-gray-700 font-bold border border-gray-200 shadow-xs">
                  {colLeads.length}
                </span>
              </div>

              {/* Column Leads List */}
              <div className="p-3 space-y-2.5 flex-1 overflow-y-auto max-h-[560px] bg-gray-50/50">
                {colLeads.length === 0 ? (
                  <div className="py-10 text-center text-xs text-gray-400">
                    Nenhum lead nesta etapa.
                  </div>
                ) : (
                  colLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable={!isReadOnlyRole}
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', lead.id)}
                      onDragEnd={() => setDragOverColumn(null)}
                      onClick={() => setSelectedLead(lead)}
                      className="p-4 rounded-2xl bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-sm cursor-pointer transition-all space-y-2 group"
                    >
                      <div className="flex items-start gap-2.5">
                        <Avatar name={lead.nome} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold text-sm text-gray-900 group-hover:text-indigo-600 transition-colors truncate">
                              {lead.nome}
                            </div>
                            <span className="text-[10px] text-gray-400 shrink-0">{lead.dataCriacao}</span>
                          </div>
                          {(lead.valorEstimado || 0) > 0 && (
                            <p className="text-xs font-bold text-emerald-700">{formatMoney(lead.valorEstimado || 0)}</p>
                          )}
                        </div>
                      </div>

                      <div className="text-[11px] text-gray-700">
                        <span className="text-gray-400">Interesse:</span>{' '}
                        <span className="font-semibold text-gray-900">{lead.produtoInteresse || 'Não especificado'}</span>
                      </div>

                      {lead.necessidade && (
                        <p className="text-[11px] text-gray-600 line-clamp-2 italic">
                          "{lead.necessidade}"
                        </p>
                      )}

                      <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[10px]">
                        <span className="text-gray-500 flex items-center gap-1.5">
                          <span>{lead.telefone ? lead.telefone : 'Sem telefone'}</span>
                          {(lead.origem === 'web_widget' || lead.id.startsWith('lead_w_')) && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                              Widget
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1">
                          {/* Link WhatsApp - usa buildLeadWhatsAppLink em vez de montar manualmente */}
                          {(() => {
  const link = buildLeadWhatsAppLink(
    lead.telefone,
    `Olá ${lead.nome}! Tudo bem? Vi que você estava conversando com nosso robô comercial sobre ${lead.produtoInteresse || businessConfig.nicho}. Podemos finalizar seu pedido?`
  );
  if (!link) return null;
  if (isDemoDiagnostico) {
    return (
      <button
        type="button"
        disabled
        title="Disponível na conta real"
        className="p-1 text-gray-300 cursor-not-allowed transition-colors"
      >
        <PhoneCall className="w-3.5 h-3.5" />
      </button>
    );
  }
  return (
    <a
      href={link}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="p-1 text-emerald-600 hover:text-emerald-700 transition-colors"
      title="Chamar no WhatsApp"
    >
      <PhoneCall className="w-3.5 h-3.5" />
    </a>
  );
})()}
                          {!isReadOnlyRole && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteLead(lead.id);
                              }}
                              title="Remover lead"
                              className="p-1 hover:text-rose-600 text-gray-400 transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Lead Detail Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 bg-gray-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-3xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div className="flex items-center gap-3">
                <Avatar name={selectedLead.nome} size="lg" />
                <div>
                  <h3 className="font-display font-bold text-gray-900 text-xl">{selectedLead.nome}</h3>
                  <span className="text-xs text-gray-500">Criado em {selectedLead.dataCriacao}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedLead(null)}
                className="text-gray-500 hover:text-gray-800 text-xs px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                ✕ Fechar
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                  <span className="text-gray-500 block text-[10px]">WhatsApp:</span>
                  <span className="text-gray-900 font-medium">{selectedLead.telefone || 'Não informado'}</span>
                </div>
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                  <label htmlFor="lead-temperatura" className="text-gray-500 block text-[10px]">
                    Temperatura:
                  </label>
                  <select
                    id="lead-temperatura"
                    value={selectedLead.temperatura}
                    disabled={isReadOnlyRole}
                    onChange={(e) => void moveLead(selectedLead.id, e.target.value as LeadTemperature)}
                    className="mt-0.5 w-full rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-bold text-indigo-600 disabled:opacity-60"
                  >
                    <option value="FRIO">Frio</option>
                    <option value="MORNO">Morno</option>
                    <option value="QUENTE">Quente</option>
                    <option value="PRONTO">Pronto</option>
                  </select>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <span className="text-gray-500 block text-[10px]">Produto de Interesse:</span>
                <span className="text-gray-900 font-semibold">{selectedLead.produtoInteresse}</span>
              </div>

              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <span className="text-gray-500 block text-[10px]">Dor / Necessidade Identificada:</span>
                <p className="text-gray-700 mt-0.5">{selectedLead.necessidade || 'Não registrada'}</p>
              </div>

              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <span className="text-gray-500 block text-[10px]">Última Interação:</span>
                <p className="text-gray-600 italic mt-0.5">"{selectedLead.ultimaMensagem}"</p>
              </div>
            </div>

            {moveError && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {moveError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              {isReadOnlyRole ? (
                <span />
              ) : (
                <button
                  onClick={() => {
                    onDeleteLead(selectedLead.id);
                    setSelectedLead(null);
                  }}
                  className="text-rose-600 hover:text-rose-700 text-xs flex items-center gap-1 font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Excluir Lead
                </button>
              )}

              {(() => {
  const link = buildLeadWhatsAppLink(
    selectedLead.telefone,
    `Olá ${selectedLead.nome}! Aqui é da ${businessConfig.nomeEmpresa}. Vi que você estava interessado em ${selectedLead.produtoInteresse}. Como posso te ajudar a concluir?`
  );
  if (!link) {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-500 font-semibold">
        Lead sem telefone válido
      </span>
    );
  }
  if (isDemoDiagnostico) {
    return (
      <button
        type="button"
        disabled
        title="Disponível na conta real"
        className="px-4 py-2.5 bg-gray-100 text-gray-400 font-semibold text-xs rounded-xl flex items-center gap-1.5 cursor-not-allowed"
      >
        <PhoneCall className="w-3.5 h-3.5" /> Disponível na conta real
      </button>
    );
  }
  return (
    <a
      href={link}
      target="_blank"
      rel="noreferrer"
      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 shadow-sm"
    >
      <PhoneCall className="w-3.5 h-3.5" /> Abrir Conversa no WhatsApp
    </a>
  );
})()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

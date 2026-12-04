/**
 * Página de venda do módulo bloqueado na demonstração.
 * Mostra descrição do módulo + botão "Quero adicionar" que abre o LeadForm existente.
 */

import React from 'react';
import { Lock, ArrowLeft } from 'lucide-react';
import { ModuloVertical } from '../config/verticals';
import { getModuloDescricao, ModuloChave, isModuloChave } from './moduleDescriptions';
import { LeadForm } from './LeadForm';
import { useNavigate } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';

interface ModuloBloqueadoDemoProps {
  modulo: ModuloVertical;
  setor: import('../config/verticals').VerticalKey;
}

export function ModuloBloqueadoDemo({ modulo, setor }: ModuloBloqueadoDemoProps) {
  const navigate = useNavigate();
  const { demoDiagnostico } = useSession();
  const [showLeadForm, setShowLeadForm] = React.useState(false);

  // Busca a descrição do módulo
  const moduloChave = modulo as ModuloChave;
  const descricao = isModuloChave(moduloChave) ? getModuloDescricao(moduloChave) : null;

  // Rótulo do módulo para o setor (usa vocabulário do setor quando disponível)
  const rotuloModulo = descricao?.rotulo || modulo;

  const handleVoltar = () => {
    navigate({ to: '/' });
  };

  const handleQueroAdicionar = () => {
    setShowLeadForm(true);
  };

  const handleLeadFormClose = () => {
    setShowLeadForm(false);
  };

  // Prepara os módulos recomendados para o LeadForm:
  // - chaves dos módulos ATIVOS do diagnóstico
  // - MAIS a chave do módulo que o usuário quer adicionar (sem duplicar)
  // A última chave indica interesse neste módulo bloqueado
  const modulosAtivos = demoDiagnostico?.modulos ?? [];
  const moduloChaveAdicionar = modulo as ModuloChave;
  const modulosRecomendados = modulosAtivos.includes(modulo)
    ? [...modulosAtivos]
    : [...modulosAtivos, moduloChaveAdicionar];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header com cadeado e título */}
      <header className="text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 mx-auto mb-4">
          <Lock className="h-8 w-8 text-amber-600" strokeWidth={2.5} />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">
          {rotuloModulo} — disponível para adicionar
        </h1>
        <p className="mt-2 text-base text-gray-600 max-w-2xl mx-auto">
          Este módulo não estava entre os recomendados no seu diagnóstico, mas você pode adicioná-lo.
        </p>
      </header>

      {/* Descrição do módulo */}
      {descricao && (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Lock className="h-6 w-6" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-gray-900">{descricao.rotulo}</h2>
              <p className="mt-1 text-sm text-gray-600">{descricao.frase}</p>
              <ul className="mt-3 space-y-2 text-sm text-gray-700">
                {descricao.itens.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="flex h-4 w-4 shrink-0 mt-0.5 text-amber-600">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Botões de ação */}
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <button
          type="button"
          onClick={handleQueroAdicionar}
          className="flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-8 py-4 text-base font-semibold text-white hover:bg-emerald-800 transition-colors shadow-lg shadow-emerald-700/25"
        >
          <Lock className="h-5 w-5" strokeWidth={2.5} />
          <span>Quero adicionar</span>
        </button>
        <button
          type="button"
          onClick={handleVoltar}
          className="flex-1 sm:flex-none flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-8 py-3 text-base font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          <span>Voltar</span>
        </button>
      </div>

      {/* Formulário de lead (modal) */}
      {showLeadForm && demoDiagnostico && (
        <LeadForm
          respostas={{
            setor: demoDiagnostico.setor,
            tamanho: demoDiagnostico.tamanho,
            doresAtuais: [],
            doresCrescimento: [],
          }}
          resultadoModulos={modulosRecomendados}
          onClose={handleLeadFormClose}
        />
      )}
    </div>
  );
}
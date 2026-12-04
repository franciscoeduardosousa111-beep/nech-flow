import React from 'react';
import { Shield } from 'lucide-react';
import { useVertical } from '../hooks/useVertical';
import { buildModulePreviews, type IaPreview } from './modulePreviewData';

type SecaoAtendente = 'simulador' | 'negocio' | 'objecoes' | 'prompt';

interface DemoAtendenteIAProps {
  secao: SecaoAtendente;
}

/** Selo "Exemplo fictício — nada é salvo" (mesmo estilo de vendas.tsx). */
function ExemploFicticioBadge() {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2 mb-5">
      <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
      <span>Exemplo fictício — nada é salvo</span>
    </div>
  );
}

function BotaoDesabilitado({ children }: { children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled
      className="px-4 py-2 text-sm font-medium text-gray-400 bg-gray-100 border border-gray-200 rounded-lg cursor-not-allowed"
    >
      {children}
    </button>
  );
}

function BalaoCliente({ texto }: { texto: string }) {
  return (
    <div className="flex justify-start mb-4">
      <div className="max-w-[75%] rounded-2xl rounded-tl-sm bg-gray-100 px-4 py-3 text-sm text-gray-800">
        {texto}
      </div>
    </div>
  );
}

function BalaoRobo({ texto }: { texto: string }) {
  return (
    <div className="flex justify-end mb-4">
      <div className="max-w-[75%] rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-3 text-sm text-white">
        {texto}
      </div>
    </div>
  );
}

function SecaoSimulador({ ia }: { ia: IaPreview }) {
  return (
    <div className="space-y-5">
      <ExemploFicticioBadge />
      <div className="border border-gray-200 rounded-xl p-4 bg-white">
        <div className="space-y-4">
          <BalaoCliente texto={ia.conversaSimulada.perguntaCliente} />
          <BalaoRobo texto={ia.conversaSimulada.respostaRobo} />
        </div>
        <div className="mt-6 flex flex-col gap-3">
          <textarea
            placeholder="Digite sua mensagem..."
            disabled
            className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 resize-none"
            rows={3}
          />
          <BotaoDesabilitado>Chat ao vivo com a IA: disponível na conta real</BotaoDesabilitado>
        </div>
      </div>
    </div>
  );
}

function SecaoNegocio({ ia }: { ia: IaPreview }) {
  return (
    <div className="space-y-5">
      <ExemploFicticioBadge />
      <div className="border border-gray-200 rounded-xl p-4 bg-white">
        <h3 className="font-semibold text-gray-900 mb-4">Base de conhecimento (exemplo)</h3>
        <dl className="space-y-4">
          {ia.baseConhecimento.map((item, idx) => (
            <div key={idx} className="border-b border-gray-100 last:border-0 pb-4">
              <dt className="font-medium text-gray-700">{item.topico}</dt>
              <dd className="mt-1 text-sm text-gray-600">{item.conteudo}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <BotaoDesabilitado>Salvar</BotaoDesabilitado>
          <BotaoDesabilitado>Gerar com IA</BotaoDesabilitado>
        </div>
        <p className="mt-3 text-xs text-gray-500">Botões desabilitados: Disponível na conta real</p>
      </div>
    </div>
  );
}

function SecaoObjecoes({ ia }: { ia: IaPreview }) {
  return (
    <div className="space-y-5">
      <ExemploFicticioBadge />
      <div className="border border-gray-200 rounded-xl p-4 bg-white">
        <h3 className="font-semibold text-gray-900 mb-4">Quebra de objeção (exemplo)</h3>
        <dl className="space-y-4">
          <div className="border-b border-gray-100 pb-4">
            <dt className="font-medium text-gray-700">Objeção do cliente</dt>
            <dd className="mt-1 text-sm text-gray-600">{ia.quebraObjecao.objeccao}</dd>
          </div>
          <div>
            <dt className="font-medium text-gray-700">Resposta sugerida</dt>
            <dd className="mt-1 text-sm text-gray-600">{ia.quebraObjecao.resposta}</dd>
          </div>
        </dl>
        <div className="mt-6">
          <BotaoDesabilitado>Testar no chat</BotaoDesabilitado>
        </div>
        <p className="mt-3 text-xs text-gray-500">Botão desabilitado: Disponível na conta real</p>
      </div>
    </div>
  );
}

function SecaoPrompt() {
  return (
    <div className="space-y-5">
      <ExemploFicticioBadge />
      <div className="border border-gray-200 rounded-xl p-4 bg-white">
        <h3 className="font-semibold text-gray-900 mb-4">Prompt e integração</h3>
        <p className="text-gray-600 mb-4">
          Na conta real, a usuária vê aqui o prompt completo do atendente IA e a chave de
          integração para conectar ao widget do site.
        </p>
        <p className="text-sm text-gray-500">
          Esta seção mostra apenas uma descrição. O prompt real e a chave de API ficam
          disponíveis apenas na conta ativa.
        </p>
      </div>
    </div>
  );
}

function SecaoIndisponivel() {
  return (
    <div className="space-y-5">
      <ExemploFicticioBadge />
      <div className="border border-gray-200 rounded-xl p-8 bg-white text-center">
        <p className="text-gray-600">Este módulo não está disponível para o seu setor.</p>
      </div>
    </div>
  );
}

export function DemoAtendenteIA({ secao }: DemoAtendenteIAProps) {
  const { key: verticalKey } = useVertical();
  const previews = buildModulePreviews(verticalKey);
  const ia = previews.ia;

  if (!ia) {
    return <SecaoIndisponivel />;
  }

  switch (secao) {
    case 'simulador':
      return <SecaoSimulador ia={ia} />;
    case 'negocio':
      return <SecaoNegocio ia={ia} />;
    case 'objecoes':
      return <SecaoObjecoes ia={ia} />;
    case 'prompt':
      return <SecaoPrompt />;
  }
}
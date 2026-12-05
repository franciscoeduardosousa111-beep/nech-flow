import React from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Shield } from 'lucide-react';
import { useVertical } from '../hooks/useVertical';
import { Card } from '../components/ui/custom/Card';
import { buildModulePreviews } from './modulePreviewData';
import { BalaoCliente, BalaoRobo } from './DemoAtendenteIA';

const ATALHOS: Array<{ to: string; titulo: string; texto: string }> = [
  { to: '/negocio', titulo: 'Configuração', texto: 'Veja um exemplo de base de conhecimento.' },
  { to: '/simulador', titulo: 'Simulador', texto: 'Veja uma conversa de exemplo.' },
  { to: '/objecoes', titulo: 'Objeções', texto: 'Veja um exemplo de quebra de objeção.' },
  { to: '/prompt', titulo: 'Prompt', texto: 'Veja o que aparece na conta real.' },
];

/** Visão geral do Atendente IA na demonstração: só exemplo, sem números inventados. */
export function DemoAtendenteVisao() {
  const { key: verticalKey } = useVertical();
  const ia = buildModulePreviews(verticalKey).ia;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
        <span>Exemplo fictício — nada é salvo</span>
      </div>

      <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
        Na conta real, esta tela mostra as conversas, os contatos captados pelo atendente e o quanto da base de
        conhecimento já está preenchido.
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {ia && (
          <Card className="!p-5">
            <h3 className="mb-3 text-sm font-semibold text-gray-900">Prévia de conversa (exemplo)</h3>
            <BalaoCliente texto={ia.conversaSimulada.perguntaCliente} />
            <BalaoRobo texto={ia.conversaSimulada.respostaRobo} />
          </Card>
        )}

        <Card className="!p-5">
          <h3 className="text-sm font-semibold text-gray-900">Atalhos</h3>
          <ul className="mt-3 divide-y divide-gray-100">
            {ATALHOS.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to as never}
                  className="group flex items-center justify-between gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900">{item.titulo}</span>
                    <span className="block text-xs text-gray-500">{item.texto}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-gray-400 group-hover:text-indigo-700" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  FileCode,
  Copy,
  Check,
  Download,
  Share2,
  Terminal,
  Code2,
  Sparkles,
  Layers,
  Webhook,
  BellRing
} from 'lucide-react';
import { BusinessConfig } from '../types';
import { buildSystemPrompt } from '../utils/promptGenerator';
import { WebhookConfigPanel } from './WebhookConfigPanel';
import { getStoredWebhookConfig } from '../utils/webhookSender';

interface PromptInspectorProps {
  businessConfig: BusinessConfig;
  authAccessToken?: string | null;
  activeCompanyId?: string | null;
  isAdminRole?: boolean;
}

export function PromptInspector({
  businessConfig,
  authAccessToken,
  activeCompanyId,
  isAdminRole = true,
}: PromptInspectorProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'prompt' | 'webhook' | 'integracao' | 'json'>('prompt');
  const webhookConfig = getStoredWebhookConfig();

  const fullPrompt = buildSystemPrompt(businessConfig);

  const copyPrompt = () => {
    navigator.clipboard.writeText(fullPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadPromptTxt = () => {
    const blob = new Blob([fullPrompt], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `PROMPT_MESTRE_${businessConfig.nomeEmpresa.toUpperCase().replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-4 mb-4">
          <div>
            <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
              <FileCode className="w-5 h-5 text-indigo-600" />
              <span>Prompt Mestre Oficial & Exportação para Automações</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Exporte o prompt de atendimento, configure webhooks para envio de leads fechados ou plugue no Typebot e n8n.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={downloadPromptTxt}
              className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold flex items-center gap-1.5 border border-gray-300 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Baixar .TXT
            </button>
            <button
              onClick={copyPrompt}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Copiado para a Área de Transferência!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copiar Prompt Mestre
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('prompt')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'prompt'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            📜 Prompt Mestre Completo (24 Regras)
          </button>
          <button
            onClick={() => setActiveTab('webhook')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'webhook'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Webhook className="w-3.5 h-3.5 text-indigo-600" />
            <span>Painel de Webhook (Leads Fechados)</span>
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                webhookConfig.enabled && webhookConfig.url
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-gray-200 text-gray-600'
              }`}
            >
              {webhookConfig.enabled && webhookConfig.url ? 'ATIVO' : 'CONFIGURAR'}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('integracao')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'integracao'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            🔌 Integração WhatsApp / Typebot / n8n
          </button>
          <button
            onClick={() => setActiveTab('json')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'json'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            📋 Schema JSON da Empresa
          </button>
        </div>
      </div>

      {/* Tab: Webhook Configuration Panel */}
      {activeTab === 'webhook' && (
        <WebhookConfigPanel
          businessConfig={businessConfig}
          authAccessToken={authAccessToken}
          activeCompanyId={activeCompanyId}
          isAdminRole={isAdminRole}
        />
      )}

      {/* Tab: Prompt Code Viewer */}
      {activeTab === 'prompt' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2 mb-3 font-mono">
            <span>system_instruction.txt • {fullPrompt.length} caracteres</span>
            <span>UTF-8 • Formato JSON Habilitado</span>
          </div>

          <pre className="font-mono text-xs text-emerald-400 whitespace-pre-wrap leading-relaxed max-h-[580px] overflow-y-auto pr-2 selection:bg-indigo-500/30">
            {fullPrompt}
          </pre>
        </div>
      )}

      {/* Tab: Integration Guide */}
      {activeTab === 'integracao' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
              <Webhook className="w-4 h-4 text-indigo-600" />
              <span>1. Integração no WhatsApp Oficial ou Evolution API</span>
            </h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Cole o <strong>Prompt Mestre</strong> como o <em>System Instruction</em> do seu fluxo de IA no Typebot, Dify, n8n, Make ou Chatwoot.
            </p>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-700 space-y-1">
              <div>• <strong>Modelo no servidor:</strong> Gemini 4 Hydrogen (contingência: Gemini 3.1 Flash-Lite)</div>
              <div>• <strong>Response Format:</strong> JSON Object (para capturar intenção e leads automaticamente)</div>
              <div>• <strong>Segurança (Fase 1):</strong> Restrito ao ambiente de testes via <code>businessId</code> resolvido no servidor</div>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-600" />
              <span>2. Chamada de API REST (Ambiente de Testes)</span>
            </h4>
            <pre className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-[11px] font-mono text-indigo-300 overflow-x-auto">
{`curl -X POST https://seu-app.run.app/api/chat \\
  -H "Content-Type: application/json" \\
  -d '{
    "businessId": "${businessConfig.id}",
    "messages": [
      { "role": "user", "content": "Quanto custa?" }
    ]
  }'`}
            </pre>
          </div>
        </div>
      )}

      {/* Tab: JSON Schema */}
      {activeTab === 'json' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <pre className="font-mono text-xs text-amber-300 whitespace-pre-wrap max-h-[500px] overflow-y-auto">
            {JSON.stringify(businessConfig, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}


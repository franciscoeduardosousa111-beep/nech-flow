import React, { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { MessageCircle, MousePointerClick, Plug, ShieldCheck } from 'lucide-react';
import { BusinessConfig } from '../types';
import { CHANNEL_TABS, ChannelTabId, isChannelTab } from '../app/channelTabs';
import { WidgetChannelPanel } from './WidgetChannelPanel';
import { WebhookConfigPanel } from './WebhookConfigPanel';
import { Badge } from './ui/custom/Badge';
import { Card } from './ui/custom/Card';
import { PageHeading } from './ui/custom/PageHeading';
import { Tabs } from './ui/custom/Tabs';

interface ChannelsPanelProps {
  businessConfig: BusinessConfig;
  authAccessToken?: string | null;
  activeCompanyId?: string | null;
  isAdminRole?: boolean;
}

/** Aba informativa: só explica como o WhatsApp funciona hoje. Não configura nem envia nada. */
function WhatsAppInfo() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <h3 className="font-display text-base font-bold text-gray-900 flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-indigo-600" />
            <span>WhatsApp no Nech Flow</span>
          </h3>
          <Badge tone="muted">Informativo</Badge>
        </div>
        <p className="text-sm text-gray-700">
          O Nech Flow ainda não se conecta sozinho a um número do WhatsApp Business. Nesta aba não há nada para ligar ou
          configurar.
        </p>
        <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3.5 text-xs text-gray-700">
          <MousePointerClick className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <p>
            <strong>O envio é sempre manual.</strong> Os botões de WhatsApp da Agenda, das Vendas e do Simulador abrem uma
            conversa no seu WhatsApp com o texto já pronto. Quem decide enviar é você, no clique. O sistema nunca manda
            mensagem sozinho.
          </p>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="border-b border-gray-100 pb-3">
          <h3 className="font-display text-base font-bold text-gray-900 flex items-center gap-2">
            <Plug className="w-4 h-4 text-indigo-600" />
            <span>Quer ligar um número oficial?</span>
          </h3>
        </div>
        <p className="text-sm text-gray-700">
          Dá para conectar o atendente ao WhatsApp usando ferramentas externas, como Typebot ou n8n, pelo Webhook. O passo a
          passo está em <strong>Atendente IA › Prompt</strong>, na aba <strong>Integração (WhatsApp, Typebot, n8n)</strong>.
        </p>
        <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3.5 text-xs text-gray-700">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <p>Chaves e segredos ficam só no servidor. Nunca cole chaves privadas em ferramentas ou sites de terceiros sem confiar neles.</p>
        </div>
        <Link
          to="/prompt"
          className="inline-flex items-center justify-center gap-2 min-h-[38px] px-4 py-[9px] rounded-[12px] bg-gray-100 hover:bg-gray-200 text-gray-900 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
        >
          Abrir Atendente IA › Prompt
        </Link>
      </Card>
    </div>
  );
}

/** Tela "Canais e integrações": três abas (Site, Webhooks, WhatsApp). */
export function ChannelsPanel({ businessConfig, authAccessToken, activeCompanyId, isAdminRole = true }: ChannelsPanelProps) {
  const [activeTab, setActiveTab] = useState<ChannelTabId>('site');

  return (
    <div className="space-y-6">
      <PageHeading
        title="Canais e integrações"
        subtitle="Seu atendente dentro do seu site e conectado às suas ferramentas"
      />

      <div className="overflow-x-auto">
        <Tabs
          items={CHANNEL_TABS.map((tab) => ({ id: tab.id, label: tab.label }))}
          activeId={activeTab}
          onChange={(id) => {
            if (isChannelTab(id)) setActiveTab(id);
          }}
          ariaLabel="Canais e integrações"
          className="min-w-max"
        />
      </div>

      {/* O Site fica montado (só escondido) para não perder o que foi digitado ao trocar de aba */}
      <div role="tabpanel" hidden={activeTab !== 'site'}>
        <WidgetChannelPanel
          businessConfig={businessConfig}
          authAccessToken={authAccessToken}
          activeCompanyId={activeCompanyId}
          isAdminRole={isAdminRole}
        />
      </div>

      {activeTab === 'webhooks' && (
        <div role="tabpanel">
          <WebhookConfigPanel
            businessConfig={businessConfig}
            authAccessToken={authAccessToken}
            activeCompanyId={activeCompanyId}
            isAdminRole={isAdminRole}
          />
        </div>
      )}

      {activeTab === 'whatsapp' && (
        <div role="tabpanel">
          <WhatsAppInfo />
        </div>
      )}
    </div>
  );
}

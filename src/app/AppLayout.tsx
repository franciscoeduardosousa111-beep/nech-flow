import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  ChevronDown,
  Lock,
  Crown,
  Building2,
} from 'lucide-react';
import {
  AuthSessionProfile,
  AuthStatusInfo,
  BusinessConfig,
  CompanyWorkspacePayload,
  LeadItem,
} from '../types';
import { NICHE_PRESETS } from '../data/presets';
import { ChatSimulator } from '../components/ChatSimulator';
import { BusinessEditor } from '../components/BusinessEditor';
import { ObjectionLab } from '../components/ObjectionLab';
import { LeadPipeline } from '../components/LeadPipeline';
import { PromptInspector } from '../components/PromptInspector';
import { InboxPanel } from '../components/InboxPanel';
import { WidgetChannelPanel } from '../components/WidgetChannelPanel';
import { AuthLoginPanel } from '../components/AuthLoginPanel';
import { CentralAdminPanel } from '../components/CentralAdminPanel';
import { CompanyDashboardPanel } from '../components/CompanyDashboardPanel';
import { dispatchWebhookEvent, getStoredWebhookConfig } from '../utils/webhookSender';
import { useSession } from './SessionProvider';
import { Outlet } from '@tanstack/react-router';

export function AppLayout() {
  const { activeTab, setActiveTab, sandboxBusinessConfig, setSandboxBusinessConfig, sandboxLeads, setSandboxLeads, authStatus, setAuthStatus, authAccessToken, setAuthAccessToken, sessionProfile, setSessionProfile, activeCompanyId, setActiveCompanyId, activeWorkspace, setActiveWorkspace, workspaceError, setWorkspaceError, isAuthenticatedWorkspace, currentWorkspaceRole, isViewerRole, canEditAgentConfig, activeBusinessConfig, activeLeads, getSandboxLeadsStorageKey, getDefaultSandboxLeadsForBusiness, readCompanySandboxLeads, loadCompanyWorkspace, handleLoginSuccess, handleLogout, handleOpenCompanyWorkspace, refreshActiveLeads, triggerLeadWebhooks, handleSaveLead, handleUpdateLead, handleDeleteLead, handleAddSampleLeads, handleSaveCompanyConfig, handleSendPromptToChat, roleDisplayName } = useSession();

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-gray-900 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Top Main Navigation Header - Professional Dark Slate (#1E293B) */}
      <header className="sticky top-0 z-40 bg-[#1E293B] border-b border-slate-700/80 shadow-md backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo and Brand Title */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold shadow-sm shadow-indigo-950/50">
                <span className="text-sm font-black tracking-wider">PM</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-semibold text-white text-base sm:text-lg tracking-tight font-display">
                    PROMPT MESTRE
                  </h1>
                  <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
                    <Sparkles className="w-2.5 h-2.5 text-indigo-400" /> NechLabs Smart Business
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 hidden sm:block">
                  {isAuthenticatedWorkspace
                    ? `Espaço Isolado: ${activeWorkspace!.company.name} · Perfil: ${roleDisplayName(currentWorkspaceRole)}`
                    : 'Atendimento Comercial Consultivo · Conversão de Leads & Quebra de Objeções'}
                </p>
              </div>
            </div>

            {/* Right Controls: Company/Niche Switcher & Auth Trigger */}
            <div className="flex items-center gap-2">
              {isAuthenticatedWorkspace && sessionProfile && sessionProfile.memberships.length > 0 ? (
                <div className="relative">
                  <select
                    value={activeCompanyId || ''}
                    onChange={(e) => {
                      if (e.target.value === '__sandbox__') {
                        setActiveCompanyId(null);
                        setActiveWorkspace(null);
                      } else if (e.target.value) {
                        handleOpenCompanyWorkspace(e.target.value);
                      }
                    }}
                    className="appearance-none bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-xs text-white font-semibold rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
                  >
                    {sessionProfile.memberships.map((m) => (
                      <option key={m.companyId} value={m.companyId} className="bg-slate-900 text-white">
                        {m.companyName} ({roleDisplayName(m.role)})
                      </option>
                    ))}
                    <option value="__sandbox__" className="bg-slate-900 text-slate-300">
                      Voltar ao Sandbox Local
                    </option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              ) : (
                <div className="relative">
                  <select
                    value={sandboxBusinessConfig.id}
                    onChange={(e) => {
                      const found = NICHE_PRESETS.find((p) => p.id === e.target.value);
                      if (found) setSandboxBusinessConfig(found);
                    }}
                    className="appearance-none bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-xs text-white font-semibold rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
                  >
                    {NICHE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id} className="bg-slate-900 text-white">
                        {preset.nomeEmpresa} ({preset.nicho.split('&')[0]})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('auth')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  sessionProfile
                    ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-200 hover:bg-emerald-600/30'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {sessionProfile ? sessionProfile.email.split('@')[0] : 'Entrar'}
                </span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs Bar */}
          <div className="flex gap-1 -mb-px overflow-x-auto no-scrollbar py-1">
            {[
              { id: 'dashboard', label: '📈 Meu Painel', count: undefined },
              { id: 'chat', label: '💬 Live Preview & Cockpit', count: undefined },
              { id: 'inbox', label: '📥 Inbox & Atendimento', count: undefined },
              { id: 'widget', label: '🌐 Widget de Site', count: undefined },
              { id: 'nicho', label: '🏢 Base de Conhecimento (14 Itens)', count: undefined },
              { id: 'objecoes', label: '🛡️ Quebra de Objeções (Regra 7)', count: undefined },
              { id: 'crm', label: '📊 Leads & Conversão', count: activeLeads.length },
              { id: 'prompt', label: '📜 Prompt Mestre & API', count: undefined },
              { id: 'central', label: '🏛️ Painel Central NechLabs', count: undefined },
              { id: 'auth', label: '🔐 Acesso & Perfis', count: undefined },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    isActive
                      ? 'border-indigo-400 text-indigo-300 bg-indigo-600/20 rounded-t-md font-bold'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 rounded-t-md'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-800 text-slate-300 font-normal">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Isolated Company Context Banner when inside a real company workspace */}
      {isAuthenticatedWorkspace && activeWorkspace && (
        <div className="bg-indigo-950 text-indigo-100 border-b border-indigo-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-indigo-300" />
              <span className="font-semibold">{activeWorkspace.company.name}</span>
              <span className="text-indigo-300">·</span>
              <span>Nicho: {activeWorkspace.company.niche}</span>
              <span className="text-indigo-300">·</span>
              <span>Papel: {roleDisplayName(currentWorkspaceRole)}</span>
            </div>
            {sessionProfile?.globalRole === 'superadmin_nech' && (
              <button
                type="button"
                onClick={() => setActiveTab('central')}
                className="text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" /> Voltar ao Painel Central
              </button>
            )}
          </div>
        </div>
      )}

      {workspaceError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 font-medium">
            {workspaceError}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white py-4 text-center text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>NechLabs Smart Business · Prompt Mestre & Atendimento Multiempresa</span>
          <span>Dúvida → Entendimento → Necessidade → Solução → Confiança → Conversão</span>
        </div>
      </footer>
    </div>
  );
}
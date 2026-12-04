import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  User,
  UserCheck,
  Search,
  Send,
  Plus,
  Clock,
  Phone,
  Mail,
  MessageSquare,
  Flame,
  ShieldAlert,
  RotateCcw,
  StickyNote,
  History,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Shield,
} from 'lucide-react';
import {
  BusinessConfig,
  ConversationCrmNote,
  InboxConversationDetail,
  InboxConversationSummary,
  LeadItem,
  MessageRecord,
} from '../types';

import { Avatar } from './ui/Avatar';
interface InboxPanelProps {
  businessConfig: BusinessConfig;
  leads: LeadItem[];
  authAccessToken?: string | null;
  activeCompanyId?: string | null;
  isReadOnlyRole?: boolean;
  isAdminRole?: boolean;
  onSaveLead: (lead: LeadItem) => void;
  onRefreshLeads?: () => void;
  txt?: {
    singular: string;
    plural: string;
    artigo: 'a' | 'o';
    deArtigo: 'da' | 'do';
    novo: string;
    nenhum: string;
    proximo: string;
    futuro: string;
    cliente: string;
    clienteMin: string;
    profissional: string;
  };
  // Demo mode props
  isDemoDiagnostico?: boolean;
  demoConversations?: InboxConversationSummary[];
}

interface SandboxInboxStore {
  conversations: InboxConversationDetail[];
}

function getSandboxStorageKey(businessId: string) {
  return `nech_sandbox_inbox_${businessId}`;
}

function createInitialSandboxConversation(businessConfig: BusinessConfig): InboxConversationDetail {
  const now = new Date();
  const convId = `sandbox-conv-${businessConfig.id}-1`;
  const contactId = `sandbox-contact-${businessConfig.id}-1`;
  const msg1Time = new Date(now.getTime() - 15 * 60_000).toISOString();
  const msg2Time = new Date(now.getTime() - 14 * 60_000).toISOString();

  return {
    conversation: {
      id: convId,
      company_id: businessConfig.id,
      contact_id: contactId,
      contactName: 'Mariana Duarte (Demo)',
      contactPhone: '(11) 98123-4567',
      contactEmail: 'mariana.duarte@exemplo.com',
      channel_type: 'simulator',
      attendance_mode: 'bot',
      status: 'open',
      last_message_at: msg2Time,
      last_message_preview: `Olá! Como posso ajudar você hoje na ${businessConfig.nomeEmpresa}?`,
      last_sender_type: 'bot',
      assigned_user_id: null,
      leadTemperature: 'MORNO',
      leadStatus: 'em_atendimento',
      leadId: null,
    },
    contact: {
      id: contactId,
      company_id: businessConfig.id,
      name: 'Mariana Duarte (Demo)',
      phone: '(11) 98123-4567',
      email: 'mariana.duarte@exemplo.com',
      metadata: {},
      created_at: msg1Time,
      updated_at: msg2Time,
    },
    messages: [
      {
        id: `msg-${Date.now()}-1`,
        company_id: businessConfig.id,
        conversation_id: convId,
        sender_type: 'contact',
        content: `Olá! Gostaria de saber mais sobre os serviços da ${businessConfig.nomeEmpresa}.`,
        used_fallback: false,
        created_at: msg1Time,
      },
      {
        id: `msg-${Date.now()}-2`,
        company_id: businessConfig.id,
        conversation_id: convId,
        sender_type: 'bot',
        content: `Olá! Seja muito bem-vindo(a) à ${businessConfig.nomeEmpresa}. 😊 Posso te apresentar nossas opções e condições. O que você procura hoje?`,
        used_fallback: false,
        created_at: msg2Time,
      },
    ],
    lead: {
      id: `lead-inbox-${businessConfig.id}-1`,
      nome: 'Mariana Duarte (Demo)',
      telefone: '(11) 98123-4567',
      email: 'mariana.duarte@exemplo.com',
      produtoInteresse: businessConfig.nicho,
      temperatura: 'MORNO',
      intencao: 'INFORMAÇÃO',
      status: 'em_atendimento',
      dataCriacao: now.toLocaleDateString('pt-BR'),
      ultimaMensagem: `Olá! Gostaria de saber mais sobre os serviços da ${businessConfig.nomeEmpresa}.`,
      mensagensTotal: 2,
    },
    crmNotes: [
      {
        id: `note-${Date.now()}-init`,
        company_id: businessConfig.id,
        conversation_id: convId,
        note_type: 'status_change',
        content: 'Conversa iniciada com atendimento automático por IA.',
        created_at: msg1Time,
      },
    ],
  };
}

export function InboxPanel({
  businessConfig,
  leads,
  authAccessToken,
  activeCompanyId,
  isReadOnlyRole = false,
  isAdminRole = false,
  onSaveLead,
  onRefreshLeads,
  isDemoDiagnostico = false,
  demoConversations = [],
}: InboxPanelProps) {
  const isAuthenticatedWorkspace = Boolean(authAccessToken && activeCompanyId);

  // Demo mode: read-only, no API calls, use demoConversations
  const demoMode = isDemoDiagnostico;

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'waiting_human' | 'in_human_care' | 'resolved'>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');

  // Data state
  const [conversations, setConversations] = useState<InboxConversationSummary[]>([]);
  const [sandboxWidgetDetails, setSandboxWidgetDetails] = useState<InboxConversationDetail[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<InboxConversationDetail | null>(null);

  // Composer & Actions state
  const [composerMode, setComposerMode] = useState<'human_agent' | 'contact'>('contact');
  const [messageInput, setMessageInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // New conversation modal state
  const [showNewConvModal, setShowNewConvModal] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');

  // Load sandbox isolated store per company/preset
  const readSandboxStore = (): SandboxInboxStore => {
    const key = getSandboxStorageKey(businessConfig.id);
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.conversations)) return parsed;
      }
    } catch {
      // fallback
    }
    const seeded: SandboxInboxStore = {
      conversations: [createInitialSandboxConversation(businessConfig)],
    };
    localStorage.setItem(key, JSON.stringify(seeded));
    return seeded;
  };

  const writeSandboxStore = (store: SandboxInboxStore) => {
    localStorage.setItem(getSandboxStorageKey(businessConfig.id), JSON.stringify(store));
  };

  const fetchSandboxWidgetConversations = async (): Promise<InboxConversationDetail[]> => {
    try {
      const res = await fetch(
        `/api/sandbox-widget/inbox?businessId=${encodeURIComponent(businessConfig.id)}`
      );
      if (!res.ok) return [];
      const data = await res.json().catch(() => ({}));
      const items = Array.isArray(data?.conversations) ? (data.conversations as InboxConversationDetail[]) : [];
      setSandboxWidgetDetails(items);
      return items;
    } catch {
      return [];
    }
  };

  const loadInboxList = async () => {
    setErrorMsg(null);

    // Demo mode: use demoConversations directly, no API calls
    if (demoMode) {
      const list = demoConversations
        .filter((c) => {
          if (statusFilter !== 'all' && c.status !== statusFilter) return false;
          if (periodFilter !== 'all') {
            const days = periodFilter === 'today' ? 1 : periodFilter === '7d' ? 7 : 30;
            if (new Date(c.last_message_at).getTime() < Date.now() - days * 86400_000) return false;
          }
          if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            return (
              c.contactName.toLowerCase().includes(q) ||
              (c.contactPhone || '').toLowerCase().includes(q) ||
              c.last_message_preview.toLowerCase().includes(q)
            );
          }
          return true;
        })
        .sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime());

      setConversations(list);
      if (list.length > 0 && (!selectedConvId || !list.some((c) => c.id === selectedConvId))) {
        setSelectedConvId(list[0].id);
      } else if (list.length === 0) {
        setSelectedConvId(null);
        setSelectedDetail(null);
      }
      return;
    }

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (periodFilter !== 'all') params.set('period', periodFilter);

        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox?${params.toString()}`,
          { headers: { Authorization: `Bearer ${authAccessToken}` } }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao carregar conversas.');
        setConversations(data.conversations || []);
        if (!selectedConvId && data.conversations?.length > 0) {
          setSelectedConvId(data.conversations[0].id);
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao listar Inbox da empresa.');
      }
      return;
    }

    const [store, widgetDetails] = await Promise.all([
      Promise.resolve(readSandboxStore()),
      fetchSandboxWidgetConversations(),
    ]);

    const combined = [...widgetDetails, ...store.conversations];
    const list = combined
      .map((d) => d.conversation)
      .filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (periodFilter !== 'all') {
          const days = periodFilter === 'today' ? 1 : periodFilter === '7d' ? 7 : 30;
          if (new Date(c.last_message_at).getTime() < Date.now() - days * 86400_000) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          return (
            c.contactName.toLowerCase().includes(q) ||
            (c.contactPhone || '').toLowerCase().includes(q) ||
            c.last_message_preview.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime());

    setConversations(list);
    if (list.length > 0 && (!selectedConvId || !list.some((c) => c.id === selectedConvId))) {
      setSelectedConvId(list[0].id);
    } else if (list.length === 0) {
      setSelectedConvId(null);
      setSelectedDetail(null);
    }
  };

  const loadConversationDetail = async (convId: string, overrideWidgetDetails?: InboxConversationDetail[]) => {
    // Demo mode: find demo conversation and create a mock detail
    if (demoMode) {
      const demoConv = demoConversations.find((c) => c.id === convId);
      if (demoConv) {
        // Create a mock InboxConversationDetail from the summary
        const mockDetail: InboxConversationDetail = {
          conversation: demoConv,
          contact: {
            id: demoConv.contact_id,
            company_id: businessConfig.id,
            name: demoConv.contactName,
            phone: demoConv.contactPhone,
            email: demoConv.contactEmail,
            metadata: {},
            created_at: demoConv.last_message_at,
            updated_at: demoConv.last_message_at,
          },
          messages: [
            {
              id: `demo-msg-${convId}-1`,
              company_id: businessConfig.id,
              conversation_id: convId,
              sender_type: 'contact',
              content: demoConv.last_message_preview,
              used_fallback: false,
              created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
            },
            {
              id: `demo-msg-${convId}-2`,
              company_id: businessConfig.id,
              conversation_id: convId,
              sender_type: 'bot',
              content: `Olá! Seja muito bem-vindo(a) à ${businessConfig.nomeEmpresa}. 😊 Como posso ajudar?`,
              used_fallback: false,
              created_at: demoConv.last_message_at,
            },
          ],
          lead: {
            id: demoConv.leadId || `demo-lead-${convId}`,
            nome: demoConv.contactName,
            telefone: demoConv.contactPhone,
            email: demoConv.contactEmail,
            produtoInteresse: businessConfig.nicho,
            temperatura: demoConv.leadTemperature,
            intencao: 'INFORMAÇÃO',
            status: 'em_atendimento',
            dataCriacao: new Date().toLocaleDateString('pt-BR'),
            ultimaMensagem: demoConv.last_message_preview,
            mensagensTotal: 2,
          },
          crmNotes: [
            {
              id: `demo-note-${convId}`,
              company_id: businessConfig.id,
              conversation_id: convId,
              note_type: 'status_change',
              content: 'Conversa de demonstração com dados fictícios.',
              created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
            },
          ],
        };
        setSelectedDetail(mockDetail);
        setComposerMode('contact');
      }
      return;
    }

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox/conversations/${encodeURIComponent(convId)}`,
          { headers: { Authorization: `Bearer ${authAccessToken}` } }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao abrir conversa.');
        setSelectedDetail(data);
        setComposerMode(data.conversation.attendance_mode === 'human' ? 'human_agent' : 'contact');
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao carregar conversa.');
      }
      return;
    }

    const widgetPool = overrideWidgetDetails || sandboxWidgetDetails;
    const widgetFound = widgetPool.find((c) => c.conversation.id === convId);
    if (widgetFound) {
      setSelectedDetail(widgetFound);
      setComposerMode('human_agent');
      return;
    }

    const store = readSandboxStore();
    const found = store.conversations.find((c) => c.conversation.id === convId) || null;
    setSelectedDetail(found);
    if (found) {
      setComposerMode(found.conversation.attendance_mode === 'human' ? 'human_agent' : 'contact');
    }
  };

  useEffect(() => {
    setSelectedConvId(null);
    setSelectedDetail(null);
    loadInboxList();
  }, [businessConfig.id, activeCompanyId, isAuthenticatedWorkspace]);

  useEffect(() => {
    loadInboxList();
  }, [searchQuery, statusFilter, periodFilter]);

  useEffect(() => {
    if (selectedConvId) {
      loadConversationDetail(selectedConvId);
    }
  }, [selectedConvId]);

  useEffect(() => {
    // Skip polling in demo mode
    if (demoMode) return;

    const timer = window.setInterval(() => {
      if (!isSending) {
        loadInboxList();
        if (selectedConvId && !isAuthenticatedWorkspace) {
          fetchSandboxWidgetConversations().then((items) => {
            const matched = items.find((c) => c.conversation.id === selectedConvId);
            if (matched) setSelectedDetail(matched);
          });
        }
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [businessConfig.id, activeCompanyId, isAuthenticatedWorkspace, selectedConvId, isSending, demoMode]);

  const handleCreateConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || isReadOnlyRole || demoMode) return;
    setErrorMsg(null);

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox/conversations`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authAccessToken}`,
            },
            body: JSON.stringify({
              contactName: newContactName.trim(),
              contactPhone: newContactPhone.trim() || undefined,
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao criar conversa.');
        setShowNewConvModal(false);
        setNewContactName('');
        setNewContactPhone('');
        await loadInboxList();
        setSelectedConvId(data.conversation.id);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao iniciar conversa.');
      }
      return;
    }

    const nowIso = new Date().toISOString();
    const convId = `sandbox-conv-${businessConfig.id}-${Date.now()}`;
    const contactId = `sandbox-contact-${Date.now()}`;
    const created: InboxConversationDetail = {
      conversation: {
        id: convId,
        company_id: businessConfig.id,
        contact_id: contactId,
        contactName: newContactName.trim(),
        contactPhone: newContactPhone.trim() || null,
        contactEmail: null,
        channel_type: 'simulator',
        attendance_mode: 'bot',
        status: 'open',
        last_message_at: nowIso,
        last_message_preview: 'Nova conversa iniciada',
        last_sender_type: 'system',
        leadTemperature: 'FRIO',
        leadStatus: 'em_atendimento',
        leadId: null,
      },
      contact: {
        id: contactId,
        company_id: businessConfig.id,
        name: newContactName.trim(),
        phone: newContactPhone.trim() || null,
        metadata: {},
        created_at: nowIso,
        updated_at: nowIso,
      },
      messages: [],
      lead: {
        id: `lead-${Date.now()}`,
        nome: newContactName.trim(),
        telefone: newContactPhone.trim() || undefined,
        produtoInteresse: businessConfig.nicho,
        temperatura: 'FRIO',
        intencao: 'CURIOSIDADE',
        status: 'em_atendimento',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        ultimaMensagem: 'Conversa iniciada',
        mensagensTotal: 0,
      },
      crmNotes: [
        {
          id: `note-${Date.now()}`,
          company_id: businessConfig.id,
          conversation_id: convId,
          note_type: 'status_change',
          content: 'Conversa criada com IA ativa.',
          created_at: nowIso,
        },
      ],
    };

    const store = readSandboxStore();
    store.conversations = [created, ...store.conversations];
    writeSandboxStore(store);
    setShowNewConvModal(false);
    setNewContactName('');
    setNewContactPhone('');
    await loadInboxList();
    setSelectedConvId(convId);
  };

  const handleTakeoverHuman = async () => {
    if (!selectedDetail || isReadOnlyRole || demoMode) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    const convId = selectedDetail.conversation.id;

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox/conversations/${encodeURIComponent(convId)}/takeover`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authAccessToken}`,
            },
            body: JSON.stringify({ reason: 'Atendimento assumido pela equipe na Inbox' }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao assumir atendimento.');
        setSelectedDetail(data);
        setComposerMode('human_agent');
        setNoticeMsg('Atendimento humano assumido. A IA está pausada nesta conversa.');
        await loadInboxList();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao assumir atendimento.');
      }
      return;
    }

    if (!isAuthenticatedWorkspace && selectedDetail.conversation.channel_type === 'web_widget') {
      try {
        const res = await fetch(
          `/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/takeover`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              businessId: businessConfig.id,
              reason: 'Atendimento assumido pelo operador na Inbox (IA pausada no Widget)',
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao assumir atendimento do widget.');
        setSelectedDetail(data);
        setComposerMode('human_agent');
        setNoticeMsg('Atendimento humano assumido no Widget. A IA está pausada nesta conversa.');
        await loadInboxList();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao assumir atendimento.');
      }
      return;
    }

    const nowIso = new Date().toISOString();
    const store = readSandboxStore();
    store.conversations = store.conversations.map((item) => {
      if (item.conversation.id !== convId) return item;
      return {
        ...item,
        conversation: {
          ...item.conversation,
          attendance_mode: 'human',
          status: 'in_human_care',
        },
        crmNotes: [
          {
            id: `note-${Date.now()}`,
            company_id: businessConfig.id,
            conversation_id: convId,
            note_type: 'mode_change',
            content: 'Atendimento assumido por humano (IA pausada nesta conversa).',
            created_at: nowIso,
          },
          ...item.crmNotes,
        ],
      };
    });
    writeSandboxStore(store);
    await loadInboxList();
    await loadConversationDetail(convId);
    setNoticeMsg('Atendimento humano assumido. A IA está pausada nesta conversa.');
  };

  const handleReleaseToAi = async () => {
    if (!selectedDetail || isReadOnlyRole || demoMode) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    const convId = selectedDetail.conversation.id;

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox/conversations/${encodeURIComponent(convId)}/release-to-ai`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${authAccessToken}` },
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao devolver para IA.');
        setSelectedDetail(data);
        setComposerMode('contact');
        setNoticeMsg('Conversa devolvida para a IA. O atendente inteligente voltará a responder.');
        await loadInboxList();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao devolver para IA.');
      }
      return;
    }

    if (!isAuthenticatedWorkspace && selectedDetail.conversation.channel_type === 'web_widget') {
      try {
        const res = await fetch(
          `/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/release-to-ai`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ businessId: businessConfig.id }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao devolver widget para IA.');
        setSelectedDetail(data);
        setNoticeMsg('Conversa devolvida para a IA. O Widget voltará a responder automaticamente.');
        await loadInboxList();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao devolver para IA.');
      }
      return;
    }

    const nowIso = new Date().toISOString();
    const store = readSandboxStore();
    store.conversations = store.conversations.map((item) => {
      if (item.conversation.id !== convId) return item;
      return {
        ...item,
        conversation: {
          ...item.conversation,
          attendance_mode: 'bot',
          status: 'open',
        },
        crmNotes: [
          {
            id: `note-${Date.now()}`,
            company_id: businessConfig.id,
            conversation_id: convId,
            note_type: 'mode_change',
            content: 'Atendimento devolvido para a IA (IA reativada nesta conversa).',
            created_at: nowIso,
          },
          ...item.crmNotes,
        ],
      };
    });
    writeSandboxStore(store);
    await loadInboxList();
    await loadConversationDetail(convId);
    setNoticeMsg('Conversa devolvida para a IA. O atendente inteligente está ativo novamente.');
  };

  const handleResolveConversation = async () => {
    if (!selectedDetail || isReadOnlyRole || demoMode) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    const convId = selectedDetail.conversation.id;

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox/conversations/${encodeURIComponent(convId)}/resolve`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authAccessToken}`,
            },
            body: JSON.stringify({ reason: 'Atendimento concluído pela equipe na Inbox.' }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao concluir conversa.');
        setSelectedDetail(data);
        setNoticeMsg('Conversa marcada como concluída e contabilizada nos indicadores.');
        await loadInboxList();
        onRefreshLeads?.();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao concluir conversa.');
      }
      return;
    }

    if (!isAuthenticatedWorkspace && selectedDetail.conversation.channel_type === 'web_widget') {
      try {
        const res = await fetch(
          `/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/resolve`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              businessId: businessConfig.id,
              reason: 'Atendimento concluído pela equipe na Inbox.',
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao concluir conversa do widget.');
        setSelectedDetail(data);
        setNoticeMsg('Conversa do Widget marcada como concluída e contabilizada nos indicadores.');
        await loadInboxList();
        onRefreshLeads?.();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao concluir conversa.');
      }
      return;
    }

    const nowIso = new Date().toISOString();
    const store = readSandboxStore();
    store.conversations = store.conversations.map((item) => {
      if (item.conversation.id !== convId) return item;
      return {
        ...item,
        conversation: {
          ...item.conversation,
          attendance_mode: 'closed',
          status: 'resolved',
          last_message_at: nowIso,
          last_sender_type: 'system',
          last_message_preview: 'Atendimento concluído pela equipe.',
        },
        messages: [
          ...item.messages,
          {
            id: `msg-${Date.now()}-sys`,
            company_id: businessConfig.id,
            conversation_id: convId,
            sender_type: 'system',
            content: 'Atendimento concluído pela equipe.',
            used_fallback: false,
            created_at: nowIso,
          },
        ],
        crmNotes: [
          {
            id: `note-${Date.now()}`,
            company_id: businessConfig.id,
            conversation_id: convId,
            note_type: 'status_change',
            content: 'Conversa marcada como concluída na Inbox.',
            created_at: nowIso,
          },
          ...item.crmNotes,
        ],
      };
    });
    writeSandboxStore(store);
    await loadInboxList();
    await loadConversationDetail(convId);
    onRefreshLeads?.();
    setNoticeMsg('Conversa concluída e contabilizada nos indicadores desta empresa.');
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail || !messageInput.trim() || isSending || isReadOnlyRole || demoMode) return;

    const text = messageInput.trim();
    const convId = selectedDetail.conversation.id;
    setIsSending(true);
    setErrorMsg(null);
    setNoticeMsg(null);

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox/conversations/${encodeURIComponent(convId)}/messages`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authAccessToken}`,
            },
            body: JSON.stringify({
              senderType: composerMode,
              content: text,
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao enviar mensagem.');
        setSelectedDetail(data.detail);
        setMessageInput('');
        if (data.aiPaused && composerMode === 'contact') {
          setNoticeMsg('Mensagem do cliente registrada. A IA permaneceu pausada porque o atendimento está com humano.');
        }
        await loadInboxList();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao enviar mensagem.');
      } finally {
        setIsSending(false);
      }
      return;
    }

    if (!isAuthenticatedWorkspace && selectedDetail.conversation.channel_type === 'web_widget') {
      try {
        const res = await fetch(
          `/api/sandbox-widget/conversations/${encodeURIComponent(convId)}/messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              businessId: businessConfig.id,
              content: text,
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao enviar resposta humana para o Widget.');
        setSelectedDetail(data);
        setMessageInput('');
        setNoticeMsg('Resposta humana enviada e exibida no Widget do visitante.');
        await loadInboxList();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao enviar resposta humana.');
      } finally {
        setIsSending(false);
      }
      return;
    }

    // Sandbox mode execution with real server-enforced AI pause rule
    try {
      const nowIso = new Date().toISOString();
      const newMsg: MessageRecord = {
        id: `msg-${Date.now()}`,
        company_id: businessConfig.id,
        conversation_id: convId,
        sender_type: composerMode,
        content: text,
        used_fallback: false,
        created_at: nowIso,
      };

      let store = readSandboxStore();
      store.conversations = store.conversations.map((item) => {
        if (item.conversation.id !== convId) return item;
        return {
          ...item,
          conversation: {
            ...item.conversation,
            last_message_at: nowIso,
            last_message_preview: text.slice(0, 120),
            last_sender_type: composerMode,
          },
          messages: [...item.messages, newMsg],
        };
      });
      writeSandboxStore(store);
      setMessageInput('');
      await loadConversationDetail(convId);

      const isHumanActive = selectedDetail.conversation.attendance_mode === 'human';
      if (composerMode === 'contact' && isHumanActive) {
        setNoticeMsg('Mensagem do cliente recebida. A IA não respondeu porque esta conversa está em atendimento humano.');
      } else if (composerMode === 'contact' && !isHumanActive) {
        const updatedItem = store.conversations.find((c) => c.conversation.id === convId)!;
        const payloadMessages = updatedItem.messages.slice(-20).map((m) => ({
          role: m.sender_type === 'contact' ? 'user' : 'assistant',
          content: m.content.slice(0, 2000),
        }));

        let chatRes = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessId: businessConfig.id,
            attendanceMode: updatedItem.conversation.attendance_mode,
            messages: payloadMessages,
          }),
        });

        if (chatRes.status === 404) {
          const syncRes = await fetch('/api/test-configs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config: businessConfig }),
          });
          if (syncRes.ok) {
            const syncData = await syncRes.json();
            chatRes = await fetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                businessId: syncData.config.id,
                attendanceMode: updatedItem.conversation.attendance_mode,
                messages: payloadMessages,
              }),
            });
          }
        }

        const chatData = await chatRes.json().catch(() => ({}));
        if (chatRes.ok && chatData.reply) {
          const botTime = new Date().toISOString();
          const botMsg: MessageRecord = {
            id: `msg-${Date.now()}-bot`,
            company_id: businessConfig.id,
            conversation_id: convId,
            sender_type: 'bot',
            content: chatData.reply,
            ai_analysis: chatData.analysis,
            ai_model_used: chatData.meta?.modelUsed || null,
            used_fallback: Boolean(chatData.meta?.isFallback),
            fallback_reason: chatData.meta?.fallbackReason || null,
            created_at: botTime,
          };

          const latestStore = readSandboxStore();
          latestStore.conversations = latestStore.conversations.map((item) => {
            if (item.conversation.id !== convId) return item;
            const nextLead = item.lead
              ? {
                  ...item.lead,
                  temperatura: chatData.analysis?.leadScore || item.lead.temperatura,
                  intencao: chatData.analysis?.intent || item.lead.intencao,
                  status: chatData.analysis?.requiresHumanHandover
                    ? ('encaminhado_humano' as const)
                    : item.lead.status,
                  ultimaMensagem: text,
                  mensagensTotal: item.messages.length + 1,
                }
              : null;

            if (nextLead && (nextLead.temperatura === 'QUENTE' || nextLead.temperatura === 'PRONTO')) {
              onSaveLead(nextLead);
            }

            return {
              ...item,
              conversation: {
                ...item.conversation,
                status: chatData.analysis?.requiresHumanHandover ? 'waiting_human' : item.conversation.status,
                last_message_at: botTime,
                last_message_preview: String(chatData.reply).slice(0, 120),
                last_sender_type: 'bot',
                leadTemperature: nextLead?.temperatura || item.conversation.leadTemperature,
                leadStatus: nextLead?.status || item.conversation.leadStatus,
              },
              messages: [...item.messages, botMsg],
              lead: nextLead,
            };
          });
          writeSandboxStore(latestStore);
        }
      }

      await loadInboxList();
      await loadConversationDetail(convId);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao processar mensagem.');
    } finally {
      setIsSending(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail || !noteInput.trim() || isReadOnlyRole || demoMode) return;
    const convId = selectedDetail.conversation.id;
    const text = noteInput.trim();

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/inbox/conversations/${encodeURIComponent(convId)}/notes`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authAccessToken}`,
            },
            body: JSON.stringify({
              content: text,
              leadId: selectedDetail.lead?.id || null,
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao salvar observação.');
        setNoteInput('');
        await loadConversationDetail(convId);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao adicionar observação.');
      }
      return;
    }

    const store = readSandboxStore();
    const newNote: ConversationCrmNote = {
      id: `note-${Date.now()}`,
      company_id: businessConfig.id,
      conversation_id: convId,
      lead_id: selectedDetail.lead?.id || null,
      note_type: 'note',
      content: text,
      created_at: new Date().toISOString(),
    };
    store.conversations = store.conversations.map((item) =>
      item.conversation.id === convId
        ? { ...item, crmNotes: [newNote, ...item.crmNotes] }
        : item
    );
    writeSandboxStore(store);
    setNoteInput('');
    await loadConversationDetail(convId);
  };

  const handleAnonymizeContact = async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !selectedDetail || !isAdminRole) return;
    try {
      const res = await fetch(
        `/api/companies/${encodeURIComponent(activeCompanyId)}/lgpd/anonymize-contact/${encodeURIComponent(selectedDetail.contact.id)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authAccessToken}`,
          },
          body: JSON.stringify({ reason: 'Solicitação do titular via Inbox' }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro na anonimização LGPD.');
      setNoticeMsg('Dados pessoais do contato anonimizados conforme LGPD.');
      await loadInboxList();
      await loadConversationDetail(selectedDetail.conversation.id);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao anonimizar contato.');
    }
  };

  const linkedLead = useMemo(() => {
    if (!selectedDetail) return null;
    if (selectedDetail.lead) return selectedDetail.lead;
    return (
      leads.find(
        (l) =>
          (selectedDetail.contact.phone && l.telefone === selectedDetail.contact.phone) ||
          l.nome.toLowerCase() === selectedDetail.contact.name.toLowerCase()
      ) || null
    );
  }, [selectedDetail, leads]);

  const statusText = (s: string) => {
    if (s === 'in_human_care') return 'Atendimento Humano';
    if (s === 'waiting_human') return 'Aguardando Humano';
    if (s === 'resolved') return 'Resolvida';
    return 'IA Ativa';
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-gray-500">Relacionamento em cada conversa</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">Mensagens</h2>
      </div>

      {demoMode && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>
      )}

      {!isAuthenticatedWorkspace && !demoMode && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Modo Sandbox Local ({businessConfig.nomeEmpresa}):</span>{' '}
            o histórico desta empresa é isolado localmente no navegador por identificador de empresa. Quando o Supabase estiver configurado, esta mesma tela persistirá conversas e mensagens diretamente no banco PostgreSQL com RLS.
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 font-medium">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-800 font-medium">
          {noticeMsg}
        </div>
      )}

      {/* 3-Column Inbox Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[640px]">
        {/* LEFT COLUMN: Conversation List & Filters */}
        <div className="lg:col-span-3 bg-white border border-gray-200 rounded-3xl shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-gray-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <span>Inbox ({conversations.length})</span>
              </h3>
              {!isReadOnlyRole && !demoMode && (
                <button
                  type="button"
                  onClick={() => setShowNewConvModal((v) => !v)}
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Nova
                </button>
              )}
            </div>

            {showNewConvModal && (
              <form onSubmit={handleCreateConversation} className="p-3 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
                <input
                  type="text"
                  required
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="Nome do cliente"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                />
                <input
                  type="text"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="Telefone (opcional)"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                />
                <div className="flex gap-1.5">
                  <button type="submit" className="flex-1 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer">
                    Criar
                  </button>
                  <button type="button" onClick={() => setShowNewConvModal(false)} className="px-3 py-2 rounded-xl border border-gray-200 text-xs cursor-pointer">
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nome ou telefone..."
                className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-xs focus:bg-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-2.5 py-2 rounded-xl border border-gray-200 text-xs bg-white text-gray-700"
              >
                <option value="all">Todos status</option>
                <option value="open">IA Ativa</option>
                <option value="waiting_human">Aguardando Humano</option>
                <option value="in_human_care">Em Humano</option>
                <option value="resolved">Resolvidas</option>
              </select>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as any)}
                className="px-2.5 py-2 rounded-xl border border-gray-200 text-xs bg-white text-gray-700"
              >
                <option value="all">Todo período</option>
                <option value="today">Hoje</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {conversations.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <MessageSquare className="w-6 h-6" />
                </span>
                <p className="text-sm font-semibold text-gray-800">Nenhuma conversa encontrada</p>
                <p className="text-xs text-gray-500">Nenhuma conversa corresponde aos filtros selecionados.</p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = selectedConvId === conv.id;
                const isHuman = conv.attendance_mode === 'human';
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedConvId(conv.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer border-l-4 ${
                      isSelected ? 'bg-indigo-50/70 border-l-indigo-600' : 'border-l-transparent hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={conv.contactName} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-gray-900 truncate">{conv.contactName}</span>
                          <span className="text-[11px] text-gray-400 shrink-0 tabular-nums">
                            {new Date(conv.last_message_at).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 truncate mt-0.5">
                          {conv.last_message_preview || 'Sem mensagens'}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                            {conv.channel_type === 'web_widget' ? '🌐 Widget Site' : '💬 Simulador'}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              conv.status === 'resolved'
                                ? 'bg-indigo-100 text-indigo-700'
                                : conv.status === 'waiting_human'
                                  ? 'bg-red-100 text-red-700'
                                  : isHuman
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {isHuman && statusText(conv.status) === 'IA Ativa' ? 'Humano' : statusText(conv.status)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* CENTER COLUMN: Chronological Conversation & AI/Human Control */}
        <div className="lg:col-span-6 bg-white border border-gray-200 rounded-3xl shadow-sm flex flex-col overflow-hidden">
          {!selectedDetail ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 p-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <MessageSquare className="w-6 h-6" />
              </span>
              <p className="text-sm font-semibold text-gray-800">Nenhuma conversa aberta</p>
              <p className="text-xs text-gray-500">Selecione uma conversa à esquerda para visualizar o histórico completo.</p>
            </div>
          ) : (
            <>
              {/* Conversation Header with Clear AI / Human Identity */}
              <div className="px-5 py-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                <div className="flex items-center gap-3">
                  <Avatar name={selectedDetail.conversation.contactName} />
                  <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-gray-900">
                      {selectedDetail.conversation.contactName}
                    </h3>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                      {selectedDetail.conversation.channel_type === 'web_widget' ? '🌐 Widget Site' : 'Simulador'}
                    </span>
                    <span className="text-xs text-gray-400">·</span>
                    {selectedDetail.conversation.status === 'resolved' ? (
                      <span className="text-xs font-semibold text-indigo-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Conversa Concluída
                      </span>
                    ) : selectedDetail.conversation.attendance_mode === 'human' ? (
                      <span className="text-xs font-semibold text-amber-700 flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5" />
                        Atendimento Humano (IA Pausada)
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                        <Bot className="w-3.5 h-3.5" />
                        IA Ativa
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {selectedDetail.contact.phone || 'Contato Web'} · Canal: {selectedDetail.conversation.channel_type}
                  </p>
                  </div>
                </div>

                {!isReadOnlyRole && !demoMode ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    {selectedDetail.conversation.status === 'resolved' ? (
                      <button
                        type="button"
                        onClick={handleReleaseToAi}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reabrir para IA</span>
                      </button>
                    ) : (
                      <>
                        {selectedDetail.conversation.attendance_mode === 'human' ? (
                          <button
                            type="button"
                            onClick={handleReleaseToAi}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Devolver para IA</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleTakeoverHuman}
                            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                            <span>Assumir Atendimento</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleResolveConversation}
                          className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Concluir</span>
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-gray-500 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Somente leitura
                  </span>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 p-5 overflow-y-auto space-y-3 bg-gray-50 max-h-[430px]">
                {selectedDetail.messages.length === 0 ? (
                  <p className="text-center text-xs text-gray-400 py-10">
                    Nenhuma mensagem trocada ainda nesta conversa.
                  </p>
                ) : (
                  selectedDetail.messages.map((msg) => {
                    const isContact = msg.sender_type === 'contact';
                    const isHumanAgent = msg.sender_type === 'human_agent';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isContact ? 'items-start' : 'items-end'}`}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1 px-1">
                          {isContact ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 font-semibold text-gray-700">
                              <User className="w-3 h-3" />
                              <span>{selectedDetail.contact.name}</span>
                            </span>
                          ) : isHumanAgent ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                              <UserCheck className="w-3 h-3 text-amber-600" />
                              <span>Atendente Humano</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700">
                              <Bot className="w-3 h-3 text-indigo-600" />
                              <span>Atendente IA {msg.used_fallback ? '(Contingência)' : ''}</span>
                            </span>
                          )}
                          <span>·</span>
                          <span className="tabular-nums">
                            {new Date(msg.created_at).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div
                          className={`max-w-[82%] px-4 py-3 rounded-2xl ${isContact ? 'rounded-tl-md' : 'rounded-tr-md'} text-xs leading-relaxed whitespace-pre-wrap border ${
                            isContact
                              ? 'bg-white border-gray-200 text-gray-900'
                              : isHumanAgent
                              ? 'bg-amber-50 border-amber-200 text-amber-950'
                              : 'bg-indigo-600 border-indigo-600 text-white'
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Message Composer */}
              <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-200 bg-white space-y-2.5">
                {!isReadOnlyRole && !demoMode && (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setComposerMode('human_agent')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          composerMode === 'human_agent'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-600'
                        }`}
                      >
                        Responder como Humano
                      </button>
                      <button
                        type="button"
                        onClick={() => setComposerMode('contact')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          composerMode === 'contact'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-600'
                        }`}
                      >
                        Simular Mensagem do Cliente
                      </button>
                    </div>
                    <span className="text-[11px] text-gray-500">
                      {selectedDetail.conversation.attendance_mode === 'human'
                        ? 'IA pausada enquanto atendimento humano estiver ativo'
                        : 'IA ativa responderá mensagens do cliente'}
                    </span>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    disabled={isReadOnlyRole || isSending || selectedDetail.conversation.status === 'resolved' || demoMode}
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder={
                      isReadOnlyRole || demoMode
                        ? 'Modo demonstração: envio de mensagens indisponível'
                        : selectedDetail.conversation.status === 'resolved'
                        ? 'Conversa concluída. Clique em Reabrir para IA para continuar o atendimento.'
                        : composerMode === 'human_agent'
                        ? 'Escreva a resposta do atendente humano...'
                        : 'Digite uma mensagem como cliente para testar resposta/pausa da IA...'
                    }
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-indigo-500 disabled:bg-gray-100"
                  />
                  <button
                    type="submit"
                    disabled={
                      isReadOnlyRole ||
                      isSending ||
                      selectedDetail.conversation.status === 'resolved' ||
                      !messageInput.trim()
                    }
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSending ? 'Enviando...' : 'Enviar'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* RIGHT COLUMN: Contact Info, CRM Lead Integration & Notes/Audit History */}
        <div className="lg:col-span-3 bg-white border border-gray-200 rounded-3xl shadow-sm p-5 flex flex-col gap-4 overflow-y-auto max-h-[680px]">
          {!selectedDetail ? (
            <div className="text-xs text-gray-400 text-center py-8">
              Detalhes do contato e CRM aparecerão aqui.
            </div>
          ) : (
            <>
              {/* Contact Data */}
              <div className="space-y-2 pb-4 border-b border-gray-100">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Dados do Contato
                  </h4>
                  {isAuthenticatedWorkspace && isAdminRole && (
                    <button
                      type="button"
                      onClick={handleAnonymizeContact}
                      className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldAlert className="w-3 h-3" /> Anonimizar LGPD
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3 py-1">
                  <Avatar name={selectedDetail.contact.name} size="lg" />
                  <p className="font-display text-lg font-bold text-gray-900">{selectedDetail.contact.name}</p>
                </div>
                <div className="space-y-1 text-xs text-gray-600">
                  <p className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-gray-400" />
                    <span>{selectedDetail.contact.phone || 'Não informado'}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-gray-400" />
                    <span>{selectedDetail.contact.email || 'Não informado'}</span>
                  </p>
                </div>
              </div>

              {/* Linked CRM Lead */}
              <div className="space-y-2 pb-4 border-b border-gray-100">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-600" />
                  <span>Lead no CRM</span>
                </h4>
                {linkedLead ? (
                  <div className="space-y-1.5 text-xs">
                    <p className="text-gray-700">
                      <span className="font-semibold">Temperatura:</span> {linkedLead.temperatura}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-semibold">Etapa comercial:</span> {linkedLead.status}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-semibold">Intenção:</span> {linkedLead.intencao}
                    </p>
                    {linkedLead.produtoInteresse && (
                      <p className="text-gray-600">
                        <span className="font-semibold">Interesse:</span> {linkedLead.produtoInteresse}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">
                    Nenhum lead qualificado vinculado ainda.
                  </p>
                )}
              </div>

              {/* CRM Observations */}
              {!isReadOnlyRole && !demoMode && (
                <form onSubmit={handleAddNote} className="space-y-2 pb-4 border-b border-gray-100">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <StickyNote className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Registrar Observação</span>
                  </label>
                  <textarea
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Anote detalhes comerciais ou combinados com o cliente..."
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!noteInput.trim()}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-gray-300 text-white text-xs font-semibold cursor-pointer"
                  >
                    Salvar Observação
                  </button>
                </form>
              )}

              {demoMode && (
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-500 flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
                  <span>Modo demonstração: anotações não são salvas</span>
                </div>
              )}

              {/* History & Notes Timeline */}
              <div className="space-y-2.5 flex-1">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-gray-500" />
                  <span>Notas e Alterações</span>
                </h4>
                {selectedDetail.crmNotes.length === 0 ? (
                  <p className="text-xs text-gray-400">Sem registros ainda.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedDetail.crmNotes.map((note) => (
                      <div key={note.id} className="p-3 rounded-2xl border border-gray-100 bg-gray-50 text-xs space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-gray-400">
                          <span>
                            {note.metadata?.kind === 'appointment_request'
                              ? 'Pedido de horário'
                              : note.metadata?.kind === 'possible_duplicate'
                              ? 'Cadastro repetido?'
                              : note.note_type === 'mode_change'
                              ? 'Controle IA/Humano'
                              : note.note_type === 'status_change'
                              ? 'Status'
                              : 'Observação'}
                          </span>
                          <span className="flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {new Date(note.created_at).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-gray-700 leading-relaxed">{note.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

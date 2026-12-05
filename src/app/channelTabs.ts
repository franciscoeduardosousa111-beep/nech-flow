// Abas da tela "Canais e integrações". Função pura: sem acesso a rede nem armazenamento.

export type ChannelTabId = 'site' | 'webhooks' | 'whatsapp';

export const CHANNEL_TABS: ReadonlyArray<{ id: ChannelTabId; label: string }> = [
  { id: 'site', label: 'Site' },
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'whatsapp', label: 'WhatsApp' },
];

export function isChannelTab(value: unknown): value is ChannelTabId {
  return CHANNEL_TABS.some((tab) => tab.id === value);
}

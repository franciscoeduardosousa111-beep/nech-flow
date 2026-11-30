export const LEAD_TEMPERATURES = ['FRIO', 'MORNO', 'QUENTE', 'PRONTO'] as const;
export type LeadTemp = (typeof LEAD_TEMPERATURES)[number];

export function parseLeadTemperature(raw: unknown): LeadTemp | null {
  return typeof raw === 'string' && (LEAD_TEMPERATURES as readonly string[]).includes(raw)
    ? (raw as LeadTemp)
    : null;
}
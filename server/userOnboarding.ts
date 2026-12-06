// Estado do tour guiado por PESSOA e por EMPRESA (tabela user_onboarding, migration 031).
// O acesso ao banco entra por parâmetro para poder ser testado sem Supabase.
// Toda consulta filtra por user_id E company_id.

export type TourStatus = 'pending' | 'completed' | 'dismissed';

export interface OnboardingDb {
  from(table: string): any;
}

/** Só 'completed' e 'dismissed' podem ser gravados pelo navegador. */
export function parseTourStatusBody(body: unknown): 'completed' | 'dismissed' | null {
  const status = body && typeof body === 'object' ? (body as { status?: unknown }).status : undefined;
  return status === 'completed' || status === 'dismissed' ? status : null;
}

export async function readTourStatus(db: OnboardingDb, userId: string, companyId: string): Promise<TourStatus> {
  const { data, error } = await db
    .from('user_onboarding')
    .select('tour_status')
    .eq('user_id', userId)
    .eq('company_id', companyId)
    .maybeSingle();
  if (error) throw error;
  const status = data?.tour_status;
  return status === 'completed' || status === 'dismissed' ? status : 'pending';
}

export async function saveTourStatus(
  db: OnboardingDb,
  userId: string,
  companyId: string,
  status: 'completed' | 'dismissed'
): Promise<void> {
  const { error } = await db.from('user_onboarding').upsert(
    {
      user_id: userId,
      company_id: companyId,
      tour_status: status,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,company_id' }
  );
  if (error) throw error;
}

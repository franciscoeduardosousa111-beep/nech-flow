import type { VerticalKey } from '../../config/verticals';

const HEALTH_VERTICALS: VerticalKey[] = ['odontologia', 'medicina', 'fisioterapia', 'psicologia'];

/** Aviso LGPD para segmentos que lidam com dados de saúde de pessoas. */
export function HealthDataNotice({ vertical }: { vertical: VerticalKey }) {
  if (!HEALTH_VERTICALS.includes(vertical)) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
      Dados de saúde são dados pessoais sensíveis pela LGPD. Antes de cadastrar pacientes reais, busque orientação
      jurídica e registre só o que for necessário.
    </div>
  );
}

-- 031_user_onboarding.sql — Lembra quem já viu (ou dispensou) o tour guiado do app.
-- Uma linha por PESSOA e por EMPRESA. Sem linha = o tour ainda não foi visto ("pending").
-- RLS ativo SEM policies para anon/authenticated; só o servidor (service_role) lê e grava,
-- sempre filtrando por user_id E company_id.
-- Se esta migration não for rodada, o app continua funcionando: o cartão do tour só não aparece.

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_onboarding (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  tour_status text NOT NULL DEFAULT 'pending' CHECK (tour_status IN ('pending', 'completed', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, company_id)
);

CREATE INDEX IF NOT EXISTS idx_user_onboarding_company ON public.user_onboarding (company_id);

ALTER TABLE public.user_onboarding ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_onboarding FROM anon, authenticated;

COMMIT;

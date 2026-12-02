-- 030_platform_leads.sql — Leads da PLATAFORMA (não de uma empresa-cliente).
-- Por isso NÃO tem company_id. Exceção consciente à regra "toda consulta filtra por company_id":
-- esta tabela pertence à Nech Flow (dona da plataforma), não a um tenant.
-- RLS ativo SEM policies para anon/authenticated; só service_role acessa via servidor.

BEGIN;

CREATE TABLE IF NOT EXISTS public.platform_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  whatsapp text NOT NULL CHECK (whatsapp ~ '^\d{10,13}$'),
  sector text NOT NULL CHECK (sector IN (
    'odontologia','medicina','veterinaria','fisioterapia','psicologia',
    'estetica','restaurante','padaria','loja','servicos'
  )),
  team_size text,
  recommended_modules text[] NOT NULL DEFAULT '{}',
  message text CHECK (message IS NULL OR char_length(message) <= 500),
  consent boolean NOT NULL CHECK (consent = true),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','won','lost')),
  source text NOT NULL DEFAULT 'demo'
);

-- RLS ativado, mas NENHUMA policy para anon/authenticated = ninguém consegue ler/escrever via RLS.
-- Apenas service_role (backend) consegue acessar, já que RLS não se aplica a service_role.
ALTER TABLE public.platform_leads ENABLE ROW LEVEL SECURITY;

-- Revoga tudo de anon e authenticated (defesa em profundidade).
REVOKE ALL ON public.platform_leads FROM anon, authenticated;

-- Índice para listagem ordenada por data
CREATE INDEX IF NOT EXISTS idx_platform_leads_created_at ON public.platform_leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_leads_status ON public.platform_leads (status);

COMMIT;
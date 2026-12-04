/**
 * Validação de origem (Origin header) para rotas de teste/sandbox.
 * Arquivo puro: sem Express, sem fetch, sem storage, sem APIs externas.
 * Responsabilidade única: decidir se um Origin é permitido.
 */

export interface OriginGuardInput {
  origin: string;
  forwardedHost: string | undefined;
  host: string | undefined;
  appUrl: string | undefined;
  localOrigins: Set<string>;
}

export interface OriginGuardResult {
  allowed: boolean;
  invalidOrigin: boolean;
}

/**
 * Extrai o host (hostname:port) de uma URL, ou retorna string vazia se inválida.
 * Nunca lança — erros de parsing resultam em host vazio.
 */
function safeHostFromUrl(urlString: string): string {
  try {
    const url = new URL(urlString);
    return url.host;
  } catch {
    return '';
  }
}

/**
 * Verifica se o Origin é permitido segundo as regras de sandbox/teste.
 *
 * Regras (ordem de prioridade):
 * 1. Origin está na lista de origens locais permitidas (localhost:3000, etc.) -> permitido
 * 2. Host do Origin === host da requisição (forwardedHost tem prioridade) -> permitido
 * 3. Host do Origin === host do APP_URL (se APP_URL for válida) -> permitido
 * 4. Origin ilegível (não parseável como URL) -> invalidOrigin: true, não permitido
 * 5. Demais casos -> não permitido, invalidOrigin: false
 *
 * Diferença chave vs implementação anterior:
 * - APP_URL inválida (ex.: sem https://, com aspas) é IGNORADA silenciosamente (nunca autoriza, nunca derruba a validação)
 * - Apenas Origin ilegível gera invalidOrigin: true
 */
export function isOriginAllowed({
  origin,
  forwardedHost,
  host,
  appUrl,
  localOrigins,
}: OriginGuardInput): OriginGuardResult {
  // 1. Origin ilegível -> invalidOrigin: true
  const originHost = safeHostFromUrl(origin);
  if (!originHost) {
    return { allowed: false, invalidOrigin: true };
  }

  // 2. Origin em localOrigins (localhost, etc.)
  if (localOrigins.has(origin)) {
    return { allowed: true, invalidOrigin: false };
  }

  // 3. Host da requisição (forwardedHost tem prioridade sobre host)
  const requestHost = forwardedHost?.split(',')[0]?.trim() || host || '';
  if (requestHost && originHost === requestHost) {
    return { allowed: true, invalidOrigin: false };
  }

  // 4. Host do APP_URL (apenas se APP_URL for válida)
  const appUrlHost = appUrl ? safeHostFromUrl(appUrl) : '';
  if (appUrlHost && originHost === appUrlHost) {
    return { allowed: true, invalidOrigin: false };
  }

  // 5. Não permitido, mas Origin era legível
  return { allowed: false, invalidOrigin: false };
}
import net from 'node:net';

export interface ClientIpInput {
  headers: Record<string, string | string[] | undefined>;
  remoteAddress: string | undefined;
  reqIp: string | undefined;
  onVercel: boolean;
  trustedProxyHops: number;
}

function isValidIp(ip: string): boolean {
  return net.isIP(ip) !== 0;
}

function normalizeIp(ip: string): string {
  // Normalize IPv4-mapped IPv6 addresses (::ffff:1.2.3.4 -> 1.2.3.4)
  if (ip.startsWith('::ffff:')) {
    return ip.slice(7);
  }
  return ip;
}

function getFirstHeaderValue(headers: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const value = headers[name.toLowerCase()];
  if (Array.isArray(value)) {
    return value[0]?.trim();
  }
  if (typeof value === 'string') {
    // Split comma-separated values (e.g., "203.0.113.195, 198.51.100.1") and take first
    return value.split(',')[0]?.trim();
  }
  return undefined;
}

/**
 * Extracts the client IP address following security best practices.
 *
 * On Vercel: trusts x-vercel-forwarded-for (set by Vercel), then x-forwarded-for, then remoteAddress.
 * Off Vercel: ignores all proxy headers unless TRUSTED_PROXY_HOPS > 0, then uses reqIp (Express trust proxy).
 * Always validates IPs with net.isIP and normalizes IPv4-mapped IPv6 addresses.
 * Returns 'unknown' if no valid IP found.
 */
export function getClientIp(input: ClientIpInput): string {
  const { headers, remoteAddress, reqIp, onVercel, trustedProxyHops } = input;

  if (onVercel) {
    // Vercel sets x-vercel-forwarded-for with the real client IP
    const vercelIp = getFirstHeaderValue(headers, 'x-vercel-forwarded-for');
    if (vercelIp && isValidIp(vercelIp)) {
      return normalizeIp(vercelIp);
    }

    // Fallback to x-forwarded-for (first value)
    const forwardedIp = getFirstHeaderValue(headers, 'x-forwarded-for');
    if (forwardedIp && isValidIp(forwardedIp)) {
      return normalizeIp(forwardedIp);
    }

    // Last resort: remoteAddress
    if (remoteAddress && isValidIp(remoteAddress)) {
      return normalizeIp(remoteAddress);
    }

    return 'unknown';
  }

  // Not on Vercel: do NOT trust any proxy headers by default
  if (trustedProxyHops > 0) {
    // Express calculates req.ip based on trust proxy setting
    if (reqIp && isValidIp(reqIp)) {
      return normalizeIp(reqIp);
    }
  }

  // Use the direct connection IP
  if (remoteAddress && isValidIp(remoteAddress)) {
    return normalizeIp(remoteAddress);
  }

  return 'unknown';
}
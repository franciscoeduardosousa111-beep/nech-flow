import { describe, it, expect, vi } from 'vitest';
import { getClientIp } from '../server/clientIp';

describe('getClientIp', () => {
  const baseInput = {
    headers: {} as Record<string, string | string[] | undefined>,
    remoteAddress: '192.168.1.100',
    reqIp: '10.0.0.50',
    onVercel: false,
    trustedProxyHops: 0,
  };

  describe('off Vercel (default)', () => {
    it('ignores x-forwarded-for and uses remoteAddress', () => {
      const input = {
        ...baseInput,
        headers: { 'x-forwarded-for': '203.0.113.195' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('ignores x-real-ip and uses remoteAddress', () => {
      const input = {
        ...baseInput,
        headers: { 'x-real-ip': '203.0.113.195' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('ignores x-vercel-forwarded-for and uses remoteAddress', () => {
      const input = {
        ...baseInput,
        headers: { 'x-vercel-forwarded-for': '203.0.113.195' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('uses reqIp when trustedProxyHops > 0', () => {
      const input = {
        ...baseInput,
        trustedProxyHops: 1,
        reqIp: '10.0.0.50',
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('10.0.0.50');
    });

    it('falls back to remoteAddress when trustedProxyHops > 0 but reqIp invalid', () => {
      const input = {
        ...baseInput,
        trustedProxyHops: 1,
        reqIp: 'not-an-ip',
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('returns unknown when nothing valid', () => {
      const input = {
        ...baseInput,
        remoteAddress: undefined,
        reqIp: undefined,
      };
      expect(getClientIp(input)).toBe('unknown');
    });
  });

  describe('on Vercel', () => {
    const vercelBase = {
      ...baseInput,
      onVercel: true,
    };

    it('uses x-vercel-forwarded-for when present and valid', () => {
      const input = {
        ...vercelBase,
        headers: { 'x-vercel-forwarded-for': '203.0.113.195' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('203.0.113.195');
    });

    it('falls back to x-forwarded-for when x-vercel-forwarded-for absent', () => {
      const input = {
        ...vercelBase,
        headers: { 'x-forwarded-for': '203.0.113.195, 198.51.100.1' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('203.0.113.195');
    });

    it('falls back to remoteAddress when both headers absent', () => {
      const input = {
        ...vercelBase,
        headers: {},
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('ignores invalid x-vercel-forwarded-for and falls back', () => {
      const input = {
        ...vercelBase,
        headers: { 'x-vercel-forwarded-for': 'not-an-ip' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('ignores invalid x-forwarded-for and falls back to remoteAddress', () => {
      const input = {
        ...vercelBase,
        headers: { 'x-forwarded-for': 'invalid' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });
  });

  describe('IP validation and normalization', () => {
    it('rejects invalid IPs (abc)', () => {
      const input = {
        ...baseInput,
        headers: { 'x-forwarded-for': 'abc' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('rejects empty string', () => {
      const input = {
        ...baseInput,
        headers: { 'x-forwarded-for': '' },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('normalizes IPv4-mapped IPv6 (::ffff:1.2.3.4 -> 1.2.3.4)', () => {
      const input = {
        ...baseInput,
        remoteAddress: '::ffff:192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('handles IPv6 addresses', () => {
      const input = {
        ...baseInput,
        remoteAddress: '2001:db8::1',
      };
      expect(getClientIp(input)).toBe('2001:db8::1');
    });

    it('handles header as array (repeated header)', () => {
      const input = {
        ...baseInput,
        headers: { 'x-forwarded-for': ['203.0.113.195', '198.51.100.1'] },
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });
  });

  describe('trustedProxyHops edge cases', () => {
    it('trustedProxyHops = 0 ignores reqIp', () => {
      const input = {
        ...baseInput,
        trustedProxyHops: 0,
        reqIp: '10.0.0.50',
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('trustedProxyHops negative treated as 0', () => {
      const input = {
        ...baseInput,
        trustedProxyHops: -1,
        reqIp: '10.0.0.50',
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('192.168.1.100');
    });

    it('trustedProxyHops string "2" works', () => {
      const input = {
        ...baseInput,
        trustedProxyHops: 2,
        reqIp: '10.0.0.50',
        remoteAddress: '192.168.1.100',
      };
      expect(getClientIp(input)).toBe('10.0.0.50');
    });
  });
});
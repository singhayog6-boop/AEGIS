import dns from 'node:dns/promises';
import net from 'node:net';

// Outbound URLs are only allowed to reach public hosts. This blocks loopback,
// private, link-local, CGNAT, multicast and metadata targets, including
// IPv4-mapped IPv6 forms such as [::ffff:127.0.0.1].
export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (/^fe[89ab]/.test(lower)) return true; // link-local
    if (/^f[cd]/.test(lower)) return true; // unique local
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
    if (mapped) return isPrivateIp(mapped[1]);
    const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      return isPrivateIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return false;
  }
  return true; // not an IP
}

export function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' || host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === 'metadata.google.internal' ||
    host === 'localtest.me' || host.endsWith('.localtest.me')
  ) {
    return true;
  }
  return net.isIP(host) ? isPrivateIp(host) : false;
}

// A local webhook receiver is a legitimate use; other private targets are not.
export function isLoopbackHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '::1' || host === '::ffff:127.0.0.1' || /^127\./.test(host);
}

export async function assertPublicHost(
  hostname: string,
  lookup: typeof dns.lookup = dns.lookup,
): Promise<void> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (isPrivateHostname(host)) {
    throw new Error('Target must not be a local or private address.');
  }
  if (net.isIP(host)) return;
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(host, { all: true }) as unknown as Array<{ address: string }>;
  } catch {
    throw new Error(`Could not resolve ${hostname}; refusing to connect to an unverified host.`);
  }
  if (!addresses.length || addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('Target resolves to a local or private address.');
  }
}

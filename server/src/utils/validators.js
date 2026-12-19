const mongoose = require('mongoose');
const dns = require('dns').promises;
const net = require('net');

const IPV4_BLOCKED_RANGES = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
].map(([address, prefix]) => [ipv4ToBigInt(address), prefix]);

const IPV6_BLOCKED_RANGES = [
  ['::', 128],
  ['::1', 128],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
].map(([address, prefix]) => [ipv6ToBigInt(address), prefix]);

function ipv4ToBigInt(address) {
  return address.split('.').reduce((value, part) => (value << 8n) | BigInt(part), 0n);
}

function ipv6ToBigInt(address) {
  const halves = address.toLowerCase().split('::');
  if (halves.length > 2) return null;

  let groups = [];
  for (const half of halves) {
    if (!half) continue;
    groups = groups.concat(half.split(':'));
  }

  const missing = 8 - groups.length;
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 1) return null;
  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves[1] ? halves[1].split(':') : [];
    groups = left.concat(Array(missing).fill('0'), right);
  }
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) {
    return null;
  }

  return groups.reduce((value, group) => (value << 16n) | BigInt(`0x${group}`), 0n);
}

function isInRange(value, base, prefix, bits) {
  const shift = BigInt(bits - prefix);
  return value >> shift === base >> shift;
}

function isBlockedAddress(address) {
  const version = net.isIP(address);
  if (version === 4) {
    const value = ipv4ToBigInt(address);
    return IPV4_BLOCKED_RANGES.some(([base, prefix]) => isInRange(value, base, prefix, 32));
  }
  if (version !== 6) return true;

  const value = ipv6ToBigInt(address);
  if (value === null) return true;
  const globalUnicast = isInRange(value, ipv6ToBigInt('2000::'), 3, 128);
  if (!globalUnicast) return true;
  return IPV6_BLOCKED_RANGES.some(([base, prefix]) => isInRange(value, base, prefix, 128));
}

function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return (
      ['http:', 'https:'].includes(parsed.protocol) &&
      !parsed.username &&
      !parsed.password &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

async function validateServiceUrl(value) {
  if (!isValidHttpUrl(value)) {
    return { valid: false, message: 'Please enter a valid http:// or https:// URL without credentials.' };
  }

  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    return { valid: false, message: 'Please enter a valid http:// or https:// URL.' };
  }

  const isDevelopmentDemo =
    process.env.NODE_ENV === 'development' &&
    parsed.protocol === 'http:' &&
    parsed.hostname === 'localhost' &&
    parsed.port === '5000' &&
    parsed.pathname === '/api/demo-target' &&
    !parsed.search &&
    !parsed.hash;
  if (isDevelopmentDemo) return { valid: true, addresses: ['127.0.0.1'] };

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  try {
    const addresses =
      net.isIP(hostname) !== 0
        ? [{ address: hostname }]
        : await dns.lookup(hostname, { all: true, verbatim: true });

    if (!addresses.length || addresses.some(({ address }) => isBlockedAddress(address))) {
      return {
        valid: false,
        message: 'The service URL must resolve only to public IP addresses.',
      };
    }

    return { valid: true, addresses: addresses.map(({ address }) => address) };
  } catch {
    return { valid: false, message: 'The service URL hostname could not be resolved.' };
  }
}

function isValidEmail(value) {
  if (typeof value !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function sanitizeNumber(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

module.exports = {
  isValidHttpUrl,
  validateServiceUrl,
  isValidEmail,
  isValidObjectId,
  sanitizeNumber,
};

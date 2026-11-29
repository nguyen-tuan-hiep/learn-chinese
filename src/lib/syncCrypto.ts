/**
 * End-to-end encryption for sync. The Sync Key never leaves the device: HKDF turns it into
 *   auth   20 bytes, base32: the Bearer token the server sees (and stores only a hash of)
 *   enc    AES-256-GCM key for each record's `{id, data}`
 *   ids    HMAC-SHA256 key that hides record ids (word ids, dates) from the server
 * The server sees only kind, hashed id, updatedAt and ciphertext. iOS (Sync.swift) does exactly the same.
 * Envelope: base64(nonce 12 ‖ ciphertext ‖ tag 16), with `kind\nhashedId` as associated data.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const te = new TextEncoder(), td = new TextDecoder()

export function base32(bytes: Uint8Array) {
  let bits = 0, value = 0, out = ''
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31]
  return out
}

function unbase32(s: string) {
  const out: number[] = []
  let bits = 0, value = 0
  for (const ch of s) {
    value = (value << 5) | ALPHABET.indexOf(ch); bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8 }
  }
  return new Uint8Array(out)
}

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const b64url = (b: Uint8Array) => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export interface SyncKeys { auth: string; enc: CryptoKey; ids: CryptoKey }

/** `key` is the grouped Sync Key ("K7QD-…"). */
export async function deriveKeys(key: string): Promise<SyncKeys> {
  const ikm = await crypto.subtle.importKey('raw', unbase32(key.replace(/-/g, '')), 'HKDF', false, ['deriveBits'])
  const bits = (info: string, n: number) => crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: te.encode('baobao-sync-v1'), info: te.encode(info) }, ikm, n * 8)
  const [auth, enc, ids] = await Promise.all([bits('auth', 20), bits('enc', 32), bits('ids', 32)])
  return {
    auth: base32(new Uint8Array(auth)),
    enc: await crypto.subtle.importKey('raw', enc, 'AES-GCM', false, ['encrypt', 'decrypt']),
    ids: await crypto.subtle.importKey('raw', ids, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
  }
}

export async function hideId(keys: SyncKeys, kind: string, id: string) {
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', keys.ids, te.encode(`${kind}\n${id}`))))
}

export async function seal(keys: SyncKeys, kind: string, hid: string, plain: unknown) {
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, additionalData: te.encode(`${kind}\n${hid}`) }, keys.enc, te.encode(JSON.stringify(plain))))
  const out = new Uint8Array(12 + ct.length); out.set(nonce); out.set(ct, 12)
  return b64(out)
}

/** Throws when the box was not sealed with this key for this record. */
export async function open(keys: SyncKeys, kind: string, hid: string, box: string): Promise<any> {
  const raw = unb64(box)
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: te.encode(`${kind}\n${hid}`) }, keys.enc, raw.slice(12))
  return JSON.parse(td.decode(plain))
}

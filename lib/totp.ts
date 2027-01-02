import crypto from "crypto";

// RFC 6238 TOTP for optional admin MFA. Enabled by setting
// ADMIN_TOTP_SECRET (base32) in Vercel; until Sabrina enrolls an
// authenticator app, login stays password-only and nothing changes
// for her. Generate a secret with `npm run totp:secret`, add it to
// the authenticator app and to Vercel, then redeploy.
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Decode(input: string): Buffer | null {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  if (!clean || /[^A-Z2-7]/.test(clean)) return null;
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return out.length >= 10 ? Buffer.from(out) : null;
}

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function codeForCounter(secret: Buffer, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = crypto.createHmac("sha1", secret).update(msg).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const binary = ((mac[offset] & 0x7f) << 24) |
    (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(binary % 1_000_000).padStart(6, "0");
}

export type TotpState = "off" | "on" | "malformed";
// A configured-but-unparseable secret must NOT silently disable MFA:
// that turned a typo in Vercel into password-only login with no sign
// anything was wrong. Callers fail closed on "malformed".
export function totpState(
  secretB32 = process.env.ADMIN_TOTP_SECRET || ""): TotpState {
  if (!secretB32.trim()) return "off";
  return base32Decode(secretB32) ? "on" : "malformed";
}
export const totpEnabled = () => totpState() === "on";

/**
 * Verify a 6-digit code (±1 step for clock drift). Returns the
 * matched counter so the caller can burn it against replay, or
 * null. A malformed configured secret verifies nothing; the login
 * route fails closed on `totpState() === "malformed"`.
 */
export function verifyTotp(code: unknown,
  secretB32 = process.env.ADMIN_TOTP_SECRET || "",
  nowMs = Date.now()): number | null {
  const secret = base32Decode(secretB32);
  if (!secret || typeof code !== "string") return null;
  const given = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(given)) return null;
  const counter = Math.floor(nowMs / 30_000);
  for (const drift of [0, -1, 1]) {
    const want = codeForCounter(secret, counter + drift);
    if (crypto.timingSafeEqual(Buffer.from(given), Buffer.from(want)))
      return counter + drift;
  }
  return null;
}

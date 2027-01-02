import crypto from "crypto";

// Signed inquiry notifications. The webhook only fires when both
// INQUIRY_NOTIFY_WEBHOOK_URL (https) and INQUIRY_NOTIFY_WEBHOOK_SECRET
// are set, and every delivery carries an HMAC over
// "<timestamp>.<body>" so the receiver can verify it really came
// from this site and is not a replay. Without a secret the inbox
// still saves the inquiry; nothing is POSTed unsigned.
export function webhookTarget(): {url: string; secret: string} | null {
  const url = process.env.INQUIRY_NOTIFY_WEBHOOK_URL || "";
  const secret = process.env.INQUIRY_NOTIFY_WEBHOOK_SECRET || "";
  if (!url || secret.length < 16) return null;
  try {
    if (new URL(url).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return {url, secret};
}

export function signWebhook(secret: string, timestamp: string,
  body: string): string {
  return "sha256=" + crypto.createHmac("sha256", secret)
    .update(`${timestamp}.${body}`).digest("hex");
}

export function verifyWebhook(secret: string, timestamp: string,
  body: string, signature: string, nowMs = Date.now()): boolean {
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowMs - ts) > 5 * 60_000)
    return false;
  const want = signWebhook(secret, timestamp, body);
  return signature.length === want.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(want));
}

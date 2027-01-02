// Generate an admin TOTP secret for MFA enrollment.
// Run locally: npm run totp:secret
// Then: 1) add the secret to your authenticator app (manual entry),
//       2) set ADMIN_TOTP_SECRET to the same value in Vercel,
//       3) redeploy. Login then asks for password + 6-digit code.
// Keep the secret private — anyone with it can mint codes.
import crypto from "crypto";
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const buf = crypto.randomBytes(20);
let bits = 0, value = 0, secret = "";
for (const byte of buf) {
  value = (value << 8) | byte; bits += 8;
  while (bits >= 5) { secret += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
}
if (bits > 0) secret += B32[(value << (5 - bits)) & 31];
console.log("ADMIN_TOTP_SECRET=" + secret);
console.log("Authenticator setup URI:");
console.log("otpauth://totp/Sabrina%20Do%20Photography:admin" +
  `?secret=${secret}&issuer=Sabrina%20Do%20Photography&digits=6&period=30`);

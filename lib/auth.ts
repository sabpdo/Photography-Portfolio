
import crypto from "crypto"; import {cookies} from "next/headers";
const secret=()=>process.env.ADMIN_PASSWORD||"";
// Hash both sides first so timingSafeEqual always compares equal-length
// digests and reveals nothing about the password length.
export function passwordMatches(candidate:unknown){
 if(!secret()||typeof candidate!=="string")return false;
 const a=crypto.createHash("sha256").update(candidate).digest();
 const b=crypto.createHash("sha256").update(secret()).digest();
 return crypto.timingSafeEqual(a,b)}
export function makeToken(){ const exp=Date.now()+7*864e5; const sig=crypto.createHmac("sha256",secret()).update(String(exp)).digest("hex"); return `${exp}.${sig}`; }
export async function isAdmin(){ if(!secret()) return false; const t=(await cookies()).get("photo_admin")?.value||""; const [exp,sig]=t.split(".");
 if(!exp||Number(exp)<Date.now()) return false;
 const want=crypto.createHmac("sha256",secret()).update(exp).digest("hex");
 return sig?.length===want.length && crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(want)); }

import crypto from "crypto";
import {cookies} from "next/headers";
import {neon} from "@neondatabase/serverless";

// Single-admin sessions. The cookie carries an opaque session id plus
// an HMAC signature; the session row lives in Neon (only a hash of
// the id is stored), so logging out — or deleting the row — revokes
// that cookie immediately instead of it staying valid until expiry.
// Without a database (local seed-only mode) the token is stateless
// and logout can only clear the cookie.
const password=()=>process.env.ADMIN_PASSWORD||"";
// Session signing uses its own secret when set, so rotating the
// login password does not have to invalidate sessions (and a leaked
// session signature key is not the password). Falls back to the
// password for existing deployments; set ADMIN_SESSION_SECRET in
// Vercel to separate them.
const secret=()=>process.env.ADMIN_SESSION_SECRET||password();
const dbUrl=()=>process.env.DATABASE_URL||process.env.POSTGRES_URL||"";
export const ADMIN_COOKIE="photo_admin";
const MAX_AGE=7*86400;
const IDLE_MS=12*3600*1000; // idle sessions die after 12h unused
type Sql=(strings:TemplateStringsArray,...values:any[])=>Promise<any[]>;
let tableReady:Promise<boolean>|null=null;
function db():Sql|null{
 const url=dbUrl(); return url?(neon(url) as unknown as Sql):null}
async function ensureTable(sql:Sql){
 if(!tableReady){
  tableReady=(async()=>{
   await sql`CREATE TABLE IF NOT EXISTS sabrina_photo_admin_sessions(
     id_hash text primary key,expires_at timestamptz NOT NULL,
     created_at timestamptz DEFAULT now())`;
   await sql`ALTER TABLE sabrina_photo_admin_sessions
     ADD COLUMN IF NOT EXISTS last_seen_at timestamptz DEFAULT now()`;
   await sql`DELETE FROM sabrina_photo_admin_sessions
     WHERE expires_at<now()`;
   return true;
  })().catch(()=>{tableReady=null;return false});
 }
 return tableReady;
}
const hash=(v:string)=>crypto.createHash("sha256").update(v).digest("hex");
const sign=(exp:string,sid:string)=>crypto
 .createHmac("sha256",secret()).update(`${exp}.${sid}`).digest("hex");
// Hash both sides first so timingSafeEqual always compares equal-length
// digests and reveals nothing about the password length.
export function passwordMatches(candidate:unknown){
 if(!password()||typeof candidate!=="string")return false;
 const a=crypto.createHash("sha256").update(candidate).digest();
 const b=crypto.createHash("sha256").update(password()).digest();
 return crypto.timingSafeEqual(a,b)}
export async function createSession():Promise<string>{
 const exp=String(Date.now()+MAX_AGE*1000);
 const sql=db();
 if(!sql)return `${exp}.local.${sign(exp,"local")}`;
 if(!(await ensureTable(sql)))throw new Error("session-store-unavailable");
 const sid=crypto.randomBytes(32).toString("hex");
 await sql`INSERT INTO sabrina_photo_admin_sessions(id_hash,expires_at)
   VALUES(${hash(sid)},to_timestamp(${Number(exp)/1000}))`;
 return `${exp}.${sid}.${sign(exp,sid)}`;
}
export const sessionCookie=(token:string)=>
 `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
export const clearedSessionCookie=
 `${ADMIN_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function parseToken(t:string){
 const [exp,sid,sig]=t.split(".");
 if(!exp||!sid||!sig||Number(exp)<Date.now())return null;
 const want=sign(exp,sid);
 if(sig.length!==want.length||
    !crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(want)))
  return null;
 return {exp,sid};
}
export async function isAdmin(){
 if(!secret())return false;
 const parsed=parseToken((await cookies()).get(ADMIN_COOKIE)?.value||"");
 if(!parsed)return false;
 const sql=db();
 if(!sql)return parsed.sid==="local";
 if(parsed.sid==="local")return false;
 try{
  if(!(await ensureTable(sql)))return false;
  const rows=await sql`SELECT last_seen_at FROM sabrina_photo_admin_sessions
    WHERE id_hash=${hash(parsed.sid)} AND expires_at>now()
      AND COALESCE(last_seen_at,created_at)>now()-(${IDLE_MS}||' milliseconds')::interval`;
  if(!rows.length)return false;
  // Slide the idle window, throttled to one write per 15 minutes.
  const seen=new Date(rows[0].last_seen_at||0).getTime();
  if(Date.now()-seen>15*60*1000)
   await sql`UPDATE sabrina_photo_admin_sessions SET last_seen_at=now()
     WHERE id_hash=${hash(parsed.sid)}`.catch(()=>{});
  return true;
 }catch{return false}
}
export async function revokeSession(){
 const parsed=parseToken((await cookies()).get(ADMIN_COOKIE)?.value||"");
 const sql=db();
 if(!parsed||!sql||parsed.sid==="local")return;
 try{
  if(await ensureTable(sql))
   await sql`DELETE FROM sabrina_photo_admin_sessions
     WHERE id_hash=${hash(parsed.sid)}`;
 }catch{/* cookie is cleared either way */}
}

// CSRF: state-changing admin requests must be same-origin. Browsers
// always send Origin on POST; Sec-Fetch-Site is the backstop. A
// request with neither (non-browser client) still needs the session
// cookie, which a cross-site form cannot attach usefully thanks to
// SameSite=Lax — but an explicit cross-site signal is refused.
export function sameOrigin(req:Request){
 const origin=req.headers.get("origin");
 if(origin){
  try{
   const host=new URL(origin).host;
   return host===new URL(req.url).host||
    host==="sabrina-photography.vercel.app";
  }catch{return false}
 }
 return req.headers.get("sec-fetch-site")!=="cross-site";
}
export const csrfRejected=()=>Response.json(
 {error:"That request didn't come from this site. Please reload and try again."},
 {status:403});

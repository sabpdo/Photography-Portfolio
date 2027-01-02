// Small in-memory limiter for login/inquiry abuse. Serverless instances
// each keep their own window, so this is a speed bump layered with the
// honeypot/timing-safe password check, not a distributed quota.
type Hit={count:number;reset:number;blockedUntil:number};
const buckets=new Map<string,Hit>();
export function clientIp(req:Request){
 // x-real-ip is set by Vercel; the first x-forwarded-for entry is
 // client-supplied and spoofable, so only trust the last hop.
 const real=req.headers.get("x-real-ip")?.trim();
 if(real)return real;
 const parts=req.headers.get("x-forwarded-for")?.split(",")||[];
 return parts[parts.length-1]?.trim()||"unknown";
}
export function rateLimit(key:string,limit:number,windowMs:number){
 const now=Date.now();
 if(buckets.size>5000){
  for(const [k,v] of buckets)if(v.reset<now&&v.blockedUntil<now)buckets.delete(k);
 }
 let hit=buckets.get(key);
 if(!hit||hit.reset<now){hit={count:0,reset:now+windowMs,blockedUntil:0};buckets.set(key,hit)}
 if(hit.blockedUntil>now)
  return {ok:false,retryAfter:Math.ceil((hit.blockedUntil-now)/1000)};
 hit.count++;
 if(hit.count>limit){
  hit.blockedUntil=now+windowMs;
  return {ok:false,retryAfter:Math.ceil(windowMs/1000)};
 }
 return {ok:true,retryAfter:0};
}
export function clearRateLimit(key:string){buckets.delete(key)}

import crypto from "crypto";
import {neon} from "@neondatabase/serverless";
// Persistent limiter: in-memory buckets reset per serverless instance,
// so login/inquiry limits live in Neon when it is configured.
let tableReady:Promise<boolean>|null=null;
function db(){
 const url=process.env.DATABASE_URL||process.env.POSTGRES_URL||"";
 return url?(neon(url) as unknown as Sql):null;
}
type Sql=(strings:TemplateStringsArray,...values:any[])=>Promise<any[]>;
async function ensureTable(sql:Sql){
 if(!tableReady){
  tableReady=(async()=>{
   await sql`CREATE TABLE IF NOT EXISTS sabrina_photo_rate_limits(
     key text primary key,count int NOT NULL DEFAULT 0,
     reset_at timestamptz NOT NULL)`;
   return true;
  })().catch(()=>{tableReady=null;return false});
 }
 return tableReady;
}
const hashed=(key:string)=>crypto.createHash("sha256").update(key).digest("hex");
export async function rateLimitPersistent(key:string,limit:number,windowMs:number){
 const sql=db();
 if(!sql||!(await ensureTable(sql)))return rateLimit(key,limit,windowMs);
 try{
  const rows=await sql`
   INSERT INTO sabrina_photo_rate_limits(key,count,reset_at)
   VALUES(${hashed(key)},1,now()+(${windowMs}||' milliseconds')::interval)
   ON CONFLICT(key) DO UPDATE SET
     count=CASE WHEN sabrina_photo_rate_limits.reset_at<now()
       THEN 1 ELSE sabrina_photo_rate_limits.count+1 END,
     reset_at=CASE WHEN sabrina_photo_rate_limits.reset_at<now()
       THEN now()+(${windowMs}||' milliseconds')::interval
       ELSE sabrina_photo_rate_limits.reset_at END
   RETURNING count,reset_at`;
  const count=Number(rows[0]?.count||1);
  if(count>limit){
   const retry=Math.max(1,Math.ceil(
    (new Date(rows[0].reset_at).getTime()-Date.now())/1000));
   return {ok:false,retryAfter:retry};
  }
  return {ok:true,retryAfter:0};
 }catch{return rateLimit(key,limit,windowMs)}
}
export async function clearRateLimitPersistent(key:string){
 clearRateLimit(key);
 const sql=db();if(!sql)return;
 try{await sql`DELETE FROM sabrina_photo_rate_limits WHERE key=${hashed(key)}`}catch{}
}

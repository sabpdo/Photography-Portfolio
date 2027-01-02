import {createSession,passwordMatches,sessionCookie,sameOrigin,csrfRejected} from "@/lib/auth";
import {clientIp,rateLimitPersistent,rateLimitPeekPersistent,
 clearRateLimitPersistent} from "@/lib/rate-limit";
import {purgeDueBlobDeletes} from "@/lib/store";
import {totpEnabled,verifyTotp} from "@/lib/totp";
export const dynamic="force-dynamic";
// Failure limits, layered:
//  - per-IP: 5 failures / 15 min, fail-closed on limiter outage;
//  - global: 60 failures / 15 min across all IPs, so rotating-IP
//    guessing is bounded too. The global cap can be used to lock
//    the password-only path for up to 15 minutes, so when TOTP MFA
//    is enrolled a valid authenticator code bypasses it — Sabrina
//    can always get in, an attacker without the code cannot.
// MFA is opt-in via ADMIN_TOTP_SECRET (see lib/totp.ts); until it
// is set, login is password-only exactly as before.
const LIMIT=5,GLOBAL_LIMIT=60,WINDOW=15*60*1000;
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));

// Lets the login form know whether to show the authenticator field.
export async function GET(){
 return Response.json({mfaEnabled:totpEnabled()});
}

export async function POST(req:Request){
 if(!sameOrigin(req))return csrfRejected();
 const key=`admin-login:${clientIp(req)}`;
 // Fail closed: if the persistent limiter is down, login pauses
 // rather than falling back to a resettable in-memory bucket.
 const bucket=await rateLimitPeekPersistent(key,LIMIT,{failClosed:true});
 if(bucket.unavailable)
  return Response.json(
   {error:"Photo admin isn't ready yet. Please try again in a minute."},
   {status:503,headers:{"retry-after":String(bucket.retryAfter)}});
 if(!bucket.ok)
  return Response.json(
   {error:"Too many tries. Wait a few minutes and try again."},
   {status:429,headers:{"retry-after":String(bucket.retryAfter)}});
 const {password,code}=await req.json().catch(()=>({}));
 if(!process.env.ADMIN_PASSWORD)
  return Response.json(
   {error:"Photo admin isn't ready yet. Please try again later."},
   {status:501});
 const mfa=totpEnabled();
 const totpCounter=mfa?verifyTotp(code):null;
 const globalBucket=await rateLimitPeekPersistent(
  "admin-login:global-failures",GLOBAL_LIMIT,{failClosed:true});
 if(globalBucket.unavailable)
  return Response.json(
   {error:"Photo admin isn't ready yet. Please try again in a minute."},
   {status:503,headers:{"retry-after":String(globalBucket.retryAfter)}});
 if(!globalBucket.ok&&totpCounter===null)
  return Response.json(
   {error:mfa
     ?"Too many failed tries. Wait a few minutes, or enter your authenticator code."
     :"Too many failed tries. Wait a few minutes and try again."},
   {status:429,headers:{"retry-after":String(globalBucket.retryAfter)}});
 const fail=async()=>{
  await rateLimitPersistent(key,LIMIT,WINDOW,{failClosed:true});
  const global=await rateLimitPersistent(
   "admin-login:global-failures",GLOBAL_LIMIT,WINDOW,{failClosed:true});
  await sleep(global.count>30?1500:350);
  return Response.json({error:"Wrong password"},{status:401});
 };
 if(!passwordMatches(password))return fail();
 if(mfa){
  if(totpCounter===null){
   await rateLimitPersistent(key,LIMIT,WINDOW,{failClosed:true});
   await rateLimitPersistent(
    "admin-login:global-failures",GLOBAL_LIMIT,WINDOW,{failClosed:true});
   await sleep(350);
   return Response.json(
    {error:"Enter the 6-digit code from your authenticator app."},
    {status:401});
  }
  // Burn the matched counter so the same code cannot be replayed
  // inside its validity window.
  const replay=await rateLimitPersistent(
   `admin-totp-used:${totpCounter}`,1,90*1000,{failClosed:true});
  if(replay.unavailable)
   return Response.json(
    {error:"Photo admin isn't ready yet. Please try again in a minute."},
    {status:503,headers:{"retry-after":String(replay.retryAfter)}});
  if(!replay.ok)
   return Response.json(
    {error:"That code was already used. Wait for the next one."},
    {status:401});
 }
 await clearRateLimitPersistent(key);
 let token:string;
 try{token=await createSession()}
 catch{return Response.json(
  {error:"Photo admin isn't ready yet. Please try again later."},
  {status:501})}
 // Opportunistic housekeeping: permanently remove Blob originals
 // whose delete-undo grace period has passed.
 await purgeDueBlobDeletes().catch(()=>{});
 return new Response(JSON.stringify({ok:true}),{headers:{
  "content-type":"application/json","set-cookie":sessionCookie(token)}});
}

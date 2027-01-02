import {createSession,passwordMatches,sessionCookie,sameOrigin,csrfRejected} from "@/lib/auth";
import {clientIp,rateLimitPersistent,
 clearRateLimitPersistent} from "@/lib/rate-limit";
import {purgeDueBlobDeletes} from "@/lib/store";
import {totpState,verifyTotp} from "@/lib/totp";
export const dynamic="force-dynamic";
// Attempt limits, layered and counted ATOMICALLY BEFORE the password
// is checked. The old peek-then-count-on-failure flow let a parallel
// burst all pass the peek before any failure was recorded, so the
// per-IP cap only bound sequential guessing.
//  - per-IP: 5 attempts / 15 min, fail-closed on limiter outage;
//    cleared on success, so Sabrina's own logins never accumulate.
//  - global: 60 attempts / 15 min across all IPs, so rotating-IP
//    guessing is bounded too. The global cap can be used to lock
//    the password-only path for up to 15 minutes, so when TOTP MFA
//    is enrolled a valid authenticator code bypasses it — Sabrina
//    can always get in, an attacker without the code cannot.
// MFA is opt-in via ADMIN_TOTP_SECRET (see lib/totp.ts); until it
// is set, login is password-only exactly as before. A malformed
// secret fails closed (503) instead of silently disabling MFA.
const LIMIT=5,GLOBAL_LIMIT=60,WINDOW=15*60*1000;
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const unavailable=(retryAfter=60)=>Response.json(
 {error:"Photo admin isn't ready yet. Please try again in a minute."},
 {status:503,headers:{"retry-after":String(retryAfter)}});

// Lets the login form know whether to show the authenticator field.
export async function GET(){
 const state=totpState();
 return Response.json({mfaEnabled:state!=="off",
  mfaMisconfigured:state==="malformed"});
}

export async function POST(req:Request){
 if(!sameOrigin(req))return csrfRejected();
 const {password,code}=await req.json().catch(()=>({}));
 if(!process.env.ADMIN_PASSWORD)
  return Response.json(
   {error:"Photo admin isn't ready yet. Please try again later."},
   {status:501});
 const state=totpState();
 if(state==="malformed")
  return Response.json(
   {error:"Authenticator login is misconfigured (ADMIN_TOTP_SECRET isn't a valid base32 secret). Fix it in Vercel, then redeploy."},
   {status:503});
 const mfa=state==="on";
 // Count this attempt first, atomically: a burst of parallel
 // guesses now shares one budget instead of racing past a peek.
 const key=`admin-login:${clientIp(req)}`;
 const bucket=await rateLimitPersistent(key,LIMIT,WINDOW,{failClosed:true});
 if(bucket.unavailable)return unavailable(bucket.retryAfter);
 if(!bucket.ok)
  return Response.json(
   {error:"Too many tries. Wait a few minutes and try again."},
   {status:429,headers:{"retry-after":String(bucket.retryAfter)}});
 const totpCounter=mfa?verifyTotp(code):null;
 let globalCount=0;
 if(totpCounter===null){
  const global=await rateLimitPersistent(
   "admin-login:global-attempts",GLOBAL_LIMIT,WINDOW,{failClosed:true});
  if(global.unavailable)return unavailable(global.retryAfter);
  globalCount=global.count;
  if(!global.ok)
   return Response.json(
    {error:mfa
      ?"Too many failed tries. Wait a few minutes, or enter your authenticator code."
      :"Too many failed tries. Wait a few minutes and try again."},
    {status:429,headers:{"retry-after":String(global.retryAfter)}});
 }
 if(!passwordMatches(password)){
  await sleep(globalCount>30?1500:350);
  return Response.json({error:"Wrong password"},{status:401});
 }
 if(mfa){
  if(totpCounter===null){
   await sleep(350);
   return Response.json(
    {error:"Enter the 6-digit code from your authenticator app."},
    {status:401});
  }
  // Burn the matched counter so the same code cannot be replayed
  // inside its validity window.
  const replay=await rateLimitPersistent(
   `admin-totp-used:${totpCounter}`,1,90*1000,{failClosed:true});
  if(replay.unavailable)return unavailable(replay.retryAfter);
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

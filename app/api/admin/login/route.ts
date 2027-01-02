import {createSession,passwordMatches,sessionCookie,sameOrigin,csrfRejected} from "@/lib/auth";
import {clientIp,rateLimitPersistent,rateLimitPeekPersistent,
 clearRateLimitPersistent} from "@/lib/rate-limit";
import {purgeDueBlobDeletes} from "@/lib/store";
export const dynamic="force-dynamic";
// Per-IP failure limit only. There is deliberately no global hard
// cap: a global bucket let anyone lock Sabrina out by failing 30
// logins from rotating IPs. Distributed failures only slow down
// further failure responses; a correct password always gets in
// (unless this same IP already burned its own failure budget).
const LIMIT=5,WINDOW=15*60*1000;
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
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
 const {password}=await req.json().catch(()=>({}));
 if(!process.env.ADMIN_PASSWORD)
  return Response.json(
   {error:"Photo admin isn't ready yet. Please try again later."},
   {status:501});
 if(!passwordMatches(password)){
  await rateLimitPersistent(key,LIMIT,WINDOW,{failClosed:true});
  const global=await rateLimitPersistent(
   "admin-login:global-failures",100000,WINDOW);
  await sleep(global.count>30?1500:350);
  return Response.json({error:"Wrong password"},{status:401});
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

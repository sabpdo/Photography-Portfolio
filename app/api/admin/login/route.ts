import {makeToken,passwordMatches} from "@/lib/auth";
import {clientIp,rateLimitPersistent,clearRateLimitPersistent} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
export async function POST(req:Request){
 const key=`admin-login:${clientIp(req)}`;
 const limit=await rateLimitPersistent(key,5,15*60*1000);
 // Global cap too: rotating IPs cannot brute-force unbounded.
 const global=limit.ok
  ?await rateLimitPersistent("admin-login:global",30,15*60*1000):limit;
 if(!limit.ok||!global.ok)
  return Response.json({error:"Too many tries. Wait a few minutes and try again."},
   {status:429,headers:{"retry-after":String(Math.max(limit.retryAfter,global.retryAfter))}});
 const {password}=await req.json().catch(()=>({}));
 if(!process.env.ADMIN_PASSWORD) return Response.json({error:"Photo admin isn't ready yet. Please try again later."},{status:501});
 if(!passwordMatches(password)) return Response.json({error:"Wrong password"},{status:401});
 await clearRateLimitPersistent(key);
 return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json","set-cookie":`photo_admin=${makeToken()}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`}});
}

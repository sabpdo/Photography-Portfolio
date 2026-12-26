
import {makeToken} from "@/lib/auth";
export async function POST(req:Request){ const {password}=await req.json();
 if(!process.env.ADMIN_PASSWORD) return Response.json({error:"ADMIN_PASSWORD not set in Vercel env vars. Add it (Production), redeploy, then log in."},{status:501});
 if(password!==process.env.ADMIN_PASSWORD) return Response.json({error:"Wrong password"},{status:401});
 return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json","set-cookie":`photo_admin=${makeToken()}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`}});
}
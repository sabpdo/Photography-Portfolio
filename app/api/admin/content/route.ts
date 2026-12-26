import {isAdmin} from "@/lib/auth"; import {getContent,mutate} from "@/lib/store";
export const dynamic="force-dynamic";
export async function GET(){ if(!await isAdmin()) return Response.json({error:"Not logged in"},{status:401});
 try{ return Response.json(await getContent(true)); }
 catch(e:any){ return Response.json({error:"Something went wrong. Please try again."},{status:501}); } }
export async function POST(req:Request){ if(!await isAdmin()) return Response.json({error:"Not logged in"},{status:401});
 try{ const {action,payload}=await req.json(); return Response.json(await mutate(action,payload)); }
 catch(e:any){ return Response.json({error:"Something went wrong. Please try again."},{status:501}); } }

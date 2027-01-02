import {isAdmin,sameOrigin,csrfRejected} from "@/lib/auth"; import {listInquiries,deleteInquiry} from "@/lib/store";
export const dynamic="force-dynamic";
export async function GET(req:Request){ if(!await isAdmin()) return Response.json({error:"Not logged in"},{status:401});
 try{ const q=new URL(req.url).searchParams;
  return Response.json(await listInquiries(
   Number(q.get("limit"))||25,Number(q.get("offset"))||0)); }
 catch{ return Response.json({error:"Couldn't load messages."},{status:500}); } }
export async function POST(req:Request){ if(!sameOrigin(req)) return csrfRejected(); if(!await isAdmin()) return Response.json({error:"Not logged in"},{status:401});
 try{ const {action,id}=await req.json();
  if(action==="deleteInquiry") await deleteInquiry(String(id||""));
  return Response.json(await listInquiries());
 }catch{ return Response.json({error:"Something went wrong. Please try again."},{status:500}); } }

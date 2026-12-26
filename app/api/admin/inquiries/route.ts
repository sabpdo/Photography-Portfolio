import {isAdmin} from "@/lib/auth"; import {listInquiries,deleteInquiry} from "@/lib/store";
export const dynamic="force-dynamic";
export async function GET(){ if(!await isAdmin()) return Response.json({error:"Not logged in"},{status:401});
 try{ return Response.json({inquiries:await listInquiries()}); }
 catch{ return Response.json({error:"Couldn't load messages."},{status:500}); } }
export async function POST(req:Request){ if(!await isAdmin()) return Response.json({error:"Not logged in"},{status:401});
 try{ const {action,id}=await req.json();
  if(action==="deleteInquiry") await deleteInquiry(String(id||""));
  return Response.json({inquiries:await listInquiries()}); }
 catch{ return Response.json({error:"Something went wrong. Please try again."},{status:500}); } }

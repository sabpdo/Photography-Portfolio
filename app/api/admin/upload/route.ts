
import {isAdmin} from "@/lib/auth"; import {put} from "@vercel/blob";
export async function POST(req:Request){ if(!await isAdmin()) return Response.json({error:"Not logged in"},{status:401});
 if(!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({error:"BLOB_READ_WRITE_TOKEN not set. In Vercel: Storage → Create Blob store → connect to project (adds token), redeploy."},{status:501});
 const form=await req.formData(); const file=form.get("file") as File;
 const blob=await put(`photos/${Date.now()}-${file.name}`,file,{access:"public"});
 return Response.json({url:blob.url}); }
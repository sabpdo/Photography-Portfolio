import {isAdmin,sameOrigin,csrfRejected} from "@/lib/auth";
import {getContent,mutate,purgeDueBlobDeletes} from "@/lib/store";
import {MutationError} from "@/lib/content";
import {revalidatePath,revalidateTag} from "next/cache";
export const dynamic="force-dynamic";
export async function GET(){
 if(!await isAdmin())
  return Response.json({error:"Not logged in"},{status:401});
 try{
  await purgeDueBlobDeletes().catch(()=>{});
  return Response.json(await getContent(true));
 }catch{
  return Response.json(
   {error:"Something went wrong. Please try again."},{status:501});
 }
}
export async function POST(req:Request){
 if(!sameOrigin(req))return csrfRejected();
 if(!await isAdmin())
  return Response.json({error:"Not logged in"},{status:401});
 try{
  const body=await req.json().catch(()=>null);
  if(!body||typeof body.action!=="string")
   return Response.json({error:"Invalid request."},{status:400});
  const out=await mutate(body.action,body.payload??{});
  // Public page/API are cached; an admin edit busts them immediately.
  revalidateTag("photo-content");
  // Layout-wide: chapter pages, prints/contact shells and the
  // sitemap all render from the same content and used to serve
  // stale copies until their own ISR window expired.
  revalidatePath("/","layout");
  return Response.json(out);
 }catch(e:any){
  if(e instanceof MutationError)
   return Response.json({error:e.message},{status:400});
  return Response.json(
   {error:"Something went wrong. Please try again."},{status:501});
 }
}

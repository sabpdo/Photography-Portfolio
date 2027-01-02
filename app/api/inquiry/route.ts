import {createInquiry} from "@/lib/store";
import {clientIp,rateLimitPersistent} from "@/lib/rate-limit";
export const dynamic="force-dynamic";
const SIZES=["8 × 10 in","11 × 14 in","16 × 20 in","24 × 36 in","Not sure yet"];
const clean=(v:any,n:number)=>String(v??"").trim().slice(0,n);
export async function POST(req:Request){
 try{
  const limit=await rateLimitPersistent(`inquiry:${clientIp(req)}`,5,10*60*1000);
  if(!limit.ok)
   return Response.json({error:"Too many messages from this connection. Please wait a few minutes, or email Sabrina instead."},
    {status:429,headers:{"retry-after":String(limit.retryAfter)}});
  const b=await req.json().catch(()=>({}));
  // Honeypot: real visitors never fill this hidden field.
  if(clean(b.website,80)) return Response.json({ok:true});
  const kind=b.kind==="print"?"print":"contact";
  const name=clean(b.name,120), email=clean(b.email,200), message=clean(b.message,4000);
  const topic=clean(b.topic,80), photoId=clean(b.photoId,120),
        photoCaption=clean(b.photoCaption,200);
  const printSize=SIZES.includes(b.printSize)?b.printSize:"";
  if(!name) return Response.json({error:"Please add your name."},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return Response.json({error:"Please add a valid email so Sabrina can reply."},{status:400});
  if(message.length<3)
    return Response.json({error:"Please write a short message."},{status:400});
  if(kind==="print"&&!photoId&&!photoCaption)
    return Response.json({error:"Please choose a photo for the print."},{status:400});
  const saved=await createInquiry({kind,name,email,topic,message,photoId,photoCaption,printSize});
  return Response.json({ok:true,id:saved.id});
 }catch(e:any){
  if(e?.message==="not-configured")
    return Response.json({error:"Messages can't be saved right now. Please email Sabrina instead."},{status:503});
  return Response.json({error:"Something went wrong saving your message. Please try again, or email Sabrina instead."},{status:500});
 }
}

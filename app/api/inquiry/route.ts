import {createInquiry} from "@/lib/store";
import {cachedPublicContent} from "@/lib/cached-content";
import {displayTitle} from "@/lib/metadata";
import {clientIp,rateLimitPersistent} from "@/lib/rate-limit";
import {sameOrigin} from "@/lib/auth";
import {webhookTarget,signWebhook} from "@/lib/webhook";
export const dynamic="force-dynamic";
const SIZES=["8 × 10 in","11 × 14 in","16 × 20 in","24 × 36 in","Not sure yet"];
const clean=(v:any,n:number)=>String(v??"").trim().slice(0,n);
// Optional new-inquiry notification. No mail service is configured
// for this site, so notification is a webhook Sabrina can point at
// anything (INQUIRY_NOTIFY_WEBHOOK_URL in Vercel); without it the
// admin inbox shows a "new since your last visit" count. Deliveries
// are HMAC-signed (INQUIRY_NOTIFY_WEBHOOK_SECRET) over
// "<timestamp>.<body>" and only sent to https endpoints — an
// unsigned webhook would let anyone forge "new inquiry" payloads
// at the receiver. Fire and forget with a short timeout: a dead
// webhook never eats a message.
async function notify(saved:any){
 const target=webhookTarget();
 if(!target)return;
 const body=JSON.stringify({source:"sabrina-photography",id:saved.id,
  kind:saved.kind,name:saved.name,topic:saved.topic,
  photoCaption:saved.photoCaption,printSize:saved.printSize,
  message:saved.message.slice(0,500)});
 const timestamp=String(Date.now());
 try{
  await fetch(target.url,{method:"POST",
   headers:{"content-type":"application/json",
    "x-sabrina-timestamp":timestamp,
    "x-sabrina-signature":signWebhook(target.secret,timestamp,body)},
   signal:AbortSignal.timeout(3000),
   body});
 }catch{/* inbox still has it */}
}
export async function POST(req:Request){
 // Same-origin only: the contact/prints forms are the sole callers.
 // A cross-site POST (form or fetch from another origin) is refused
 // before it can store an inquiry or trigger the webhook.
 if(!sameOrigin(req))
  return Response.json(
   {error:"That message didn't come from this site. Please reload and try again."},
   {status:403});
 try{
  // Validation runs BEFORE the limiter: a typo'd email or an empty
  // message used to burn the shared per-IP budget, so one person
  // behind a NAT (office, school, carrier) could lock out everyone
  // else on that address with invalid submits. Only well-formed
  // submissions count now.
  const raw=await req.text();
  if(raw.length>20000)
   return Response.json({error:"That message is too long. Please shorten it, or email Sabrina instead."},{status:413});
  const b=(()=>{try{return JSON.parse(raw)}catch{return{}}})();
  // Spam trap, tuned so it cannot swallow a real message: browser
  // autofill sometimes fills hidden fields, so a filled trap only
  // drops the message when the form was also submitted implausibly
  // fast (under 2s from render). A human-paced submit is always
  // processed, trap or not. `website` is the legacy field name.
  const trap=clean(b.hpConfirm??b.website,80);
  const startedAt=Number(b.startedAt);
  const elapsed=Number.isFinite(startedAt)&&startedAt>0
    ?Date.now()-startedAt:Infinity;
  // Drop only the clear bot shape: trap filled AND submitted in
  // under 800ms (a human who autofilled still has to type a
  // message). Anything slower is processed — losing a real inquiry
  // to an autofill quirk is worse than storing one spam row.
  if(trap&&elapsed<800) return Response.json({ok:true});
  const kind=b.kind==="print"?"print":"contact";
  const name=clean(b.name,120), email=clean(b.email,200), message=clean(b.message,4000);
  const topic=clean(b.topic,80);
  let photoId=clean(b.photoId,160);
  // The stored caption is NEVER client-supplied (spoofing: anyone
  // could file an inquiry naming a fake title as if it were the
  // photo's). It is canonicalized from the photo id below, or left
  // empty; a typed title travels inside the visitor's message.
  let photoCaption="";
  const printSize=SIZES.includes(b.printSize)?b.printSize:"";
  if(!name) return Response.json({error:"Please add your name."},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return Response.json({error:"Please add a valid email so Sabrina can reply."},{status:400});
  if(message.length<3)
    return Response.json({error:"Please write a short message."},{status:400});
  if(kind==="print"&&!photoId&&message.length<3)
    return Response.json({error:"Please choose a photo for the print."},{status:400});
  if(photoId){
   // Exact-photo inquiries are canonicalized server-side: the id
   // must be a currently public photo, and the stored caption is
   // that photo's real title, not whatever the client sent.
   const content=await cachedPublicContent().catch(()=>null);
   const photo=content?.photos.find(p=>p.id===photoId);
   if(!photo)
    return Response.json(
     {error:"That photo could not be found. Please open it again and tap Order a print."},
     {status:400});
   photoCaption=displayTitle(photo)||photo.caption||photoId;
  }
  // NAT-aware limits: a generous per-IP ceiling for shared
  // addresses, plus a tighter per-sender limit that follows the
  // spammer across addresses.
  const ipLimit=await rateLimitPersistent(
   `inquiry:${clientIp(req)}`,12,10*60*1000);
  if(!ipLimit.ok)
   return Response.json({error:"Too many messages from this connection. Please wait a few minutes, or email Sabrina instead."},
    {status:429,headers:{"retry-after":String(ipLimit.retryAfter)}});
  // Keyed by email+IP, not email alone: a per-email cap let anyone
  // lock a victim out of the form by submitting as them. The per-IP
  // ceiling above still bounds a single source; this bounds one
  // sender identity from one connection.
  const emailLimit=await rateLimitPersistent(
   `inquiry-email:${email.toLowerCase()}:${clientIp(req)}`,5,60*60*1000);
  if(!emailLimit.ok)
   return Response.json({error:"You've sent a few messages already. Sabrina will reply by email — please wait a bit before sending another."},
    {status:429,headers:{"retry-after":String(emailLimit.retryAfter)}});
  const saved=await createInquiry({kind,name,email,topic,message,photoId,photoCaption,printSize});
  await notify(saved);
  return Response.json({ok:true,id:saved.id});
 }catch(e:any){
  if(e?.message==="not-configured")
    return Response.json({error:"Messages can't be saved right now. Please email Sabrina instead."},{status:503});
  return Response.json({error:"Something went wrong saving your message. Please try again, or email Sabrina instead."},{status:500});
 }
}

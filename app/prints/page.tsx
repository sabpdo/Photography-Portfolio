import {headers} from "next/headers";
import {cachedPublicContent} from "@/lib/cached-content";
import {protectPublicContent} from "@/lib/protected-content";
import {normalizeProfile} from "@/lib/profile";
import {obfuscateEmail} from "@/lib/email";
import {displayTitle} from "@/lib/metadata";
import {jsonLdScript} from "@/lib/json-ld";
import photoRatios from "@/lib/photo-dimensions.json";
import PrintsClient from "./PrintsClient";

// Server-rendered shell: profile, sizes and the selected photo's
// thumbnail are in the first HTML (no client fetch, no layout
// shift); only the form itself is a client component. Prices are
// quoted per photo, so the structured data lists sizes with
// price-on-request instead of inventing amounts.
export const revalidate=60;
const SIZES=["8 × 10 in","11 × 14 in","16 × 20 in","24 × 36 in"];
export default async function PrintsPage(
 {searchParams}:{searchParams:Promise<{photo?:string;id?:string}>}){
 const q=await searchParams;
 const content=await cachedPublicContent().catch(()=>null);
 const rawProfile=(content as any)?.profile;
 const profile=normalizeProfile(
  protectPublicContent(content as any)?.profile);
 const id=(q.id||"").slice(0,160);
 const photo=id?content?.photos.find(p=>p.id===id):undefined;
 // Only a resolved photo id names the photo. A bare ?photo=<text>
 // is visitor-supplied and must not be presented (or stored) as
 // the photograph's title.
 const title=photo?(displayTitle(photo)||photo.caption||""):"";
 const ratio=photo
  ?(photoRatios as Record<string,number>)[photo.id]||1.5:1.5;
 const thumbnail=photo?{
  src:`/api/photo/${encodeURIComponent(photo.id)}?w=640`,
  width:640,height:Math.round(640/ratio),
  alt:title||"Photograph by Sabrina Do"}:null;
 const nonce=(await headers()).get("x-nonce")||undefined;
 const jsonLd={"@context":"https://schema.org","@type":"Service",
  name:"Photography prints and licensing",
  provider:{"@type":"Person",name:"Sabrina Do",
   url:"https://sabrina-photography.vercel.app"},
  areaServed:"Worldwide",
  description:"Prints and editorial/commercial licensing of photographs by Sabrina Do. Prices are quoted per photograph and size.",
  hasOfferCatalog:{"@type":"OfferCatalog",name:"Print sizes",
   itemListElement:SIZES.map(s=>({"@type":"Offer",
    itemOffered:{"@type":"Product",name:`Photographic print, ${s}`},
    description:"Price on request",
    url:"https://sabrina-photography.vercel.app/prints"}))}};
 return <>
  <script type="application/ld+json" nonce={nonce}
   dangerouslySetInnerHTML={{__html:jsonLdScript(jsonLd)}}/>
  <PrintsClient profile={profile}
   scrambledEmail={obfuscateEmail(rawProfile?.email||"")}
   initialPhoto={title} initialPhotoId={photo?photo.id:""}
   thumbnail={thumbnail}/>
 </>;
}

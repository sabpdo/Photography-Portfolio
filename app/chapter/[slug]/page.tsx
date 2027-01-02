import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {headers} from "next/headers";
import photoRatios from "@/lib/photo-dimensions.json";
import {cachedPublicContent} from "@/lib/cached-content";
import {protectPublicContent} from "@/lib/protected-content";
import {resolveChapter,chapterPath,chapterHash} from "@/lib/chapter-route";
import {displayTitle,displayLocation} from "@/lib/metadata";
import {jsonLdScript} from "@/lib/json-ld";
import {SiteHeader,SiteFooter} from "../../SiteChrome";
import "../../book.css";

export const revalidate=60;

// A chapter URL is its own page — this chapter's photographs with
// their captions — not a second copy of the homepage. It ships
// only this chapter's photos; "View larger" opens the photo in the
// home chapter view via the matching hash route.
async function load(slug:string){
 const content=protectPublicContent(await cachedPublicContent()) as any;
 const sec=content?resolveChapter(decodeURIComponent(slug),content.sections):null;
 return {content,sec};
}

export async function generateMetadata(
 {params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params;
 try{
  const {content,sec}=await load(slug);
  const photos=sec?(content?.photos||[]).filter((p:any)=>p.sectionId===sec.id):[];
  if(!sec||!photos.length)return {title:"Sabrina Do Photography",
   robots:{index:false,follow:true}};
  const places=[...new Set(photos.map((p:any)=>displayLocation(p)).filter(Boolean))].slice(0,4);
  const description=`${sec.title} — ${photos.length} photographs by Sabrina Do`+
   (places.length?`, including ${places.join(", ")}`:"")+".";
  const url=chapterPath(sec,content.sections);
  // Chapter cover as the social card, through the capped proxy.
  const cover=photos[0];
  const ogImage=cover
   ?{url:`/api/photo/${encodeURIComponent(cover.id)}?w=1200`,
     width:1200,height:Math.round(1200/((photoRatios as Record<string,number>)[cover.id]||1.5)),
     alt:`${sec.title} — photograph by Sabrina Do`}
   :{url:"/og-photo",width:1200,height:630,alt:"Sabrina Do Photography"};
  return {title:`${sec.title} — Sabrina Do Photography`,description,
   alternates:{canonical:url},
   openGraph:{title:`${sec.title} — Sabrina Do Photography`,description,
    type:"website",url,images:[ogImage]},
   twitter:{card:"summary_large_image",
    title:`${sec.title} — Sabrina Do Photography`,description,
    images:[ogImage.url]}};
 }catch{return {title:"Sabrina Do Photography"}}
}

export default async function ChapterPage(
 {params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const {content,sec}=await load(slug).catch(()=>({content:null,sec:null}));
 if(!sec||!content)notFound();
 const photos=content.photos.filter((p:any)=>p.sectionId===sec.id);
 // An empty chapter is not a public page (home and sitemap already
 // omit it); don't serve an indexable shell with zero photographs.
 if(!photos.length)notFound();
 const profile=content.profile||{};
 const hash=chapterHash(sec,content.sections);
 const jsonLd={"@context":"https://schema.org","@type":"ImageGallery",
  name:sec.title,
  url:`https://sabrina-photography.vercel.app${chapterPath(sec,content.sections)}`,
  author:{"@type":"Person",name:"Sabrina Do"},
  hasPart:photos.map((p:any)=>({"@type":"Photograph",
   name:displayTitle(p)||sec.title,
   ...(displayLocation(p)?{contentLocation:displayLocation(p)}:{})}))};
 const alt=(p:any)=>(p.altText||"").trim()||
  [displayTitle(p),displayLocation(p)].filter(Boolean).join(", ")||
  "Photograph by Sabrina Do";
 const meta=(p:any)=>[displayLocation(p),(p.date||"").trim(),
  (p.camera||"").trim(),(p.exif||"").trim()].filter(Boolean).join(" · ");
 const nonce=(await headers()).get("x-nonce")||undefined;
 return <main className="bk chapter-page">
  <script type="application/ld+json" nonce={nonce}
   dangerouslySetInnerHTML={{__html:jsonLdScript(jsonLd)}}/>
  <div className="bk-showcase-top contact-top chapter-page-top">
   <SiteHeader dark name={profile.name||"Sabrina Do"}/>
  </div>
  <div className="chapter-page-head">
   <h1>{sec.title}</h1>
   <p>{photos.length} photograph{photos.length===1?"":"s"} by{" "}
    {profile.name||"Sabrina Do"}.{" "}
    <a href={`/${hash}`}>Open in the gallery</a></p>
  </div>
  <div className="chapter-page-grid">
   {photos.map((p:any,i:number)=>{
    const title=displayTitle(p);
    return <figure key={p.id} id={`photo-${p.id}`}
      className="chapter-page-item">
     <a href={`/${hash}/photo/${encodeURIComponent(p.id)}`}
       aria-label={title?`View ${title} larger`:"View photograph larger"}>
      <img src={`/api/photo/${encodeURIComponent(p.id)}?w=800`}
       srcSet={`/api/photo/${encodeURIComponent(p.id)}?w=400 400w, `+
        `/api/photo/${encodeURIComponent(p.id)}?w=800 800w, `+
        `/api/photo/${encodeURIComponent(p.id)}?w=1200 1200w`}
       sizes="(max-width:640px) 100vw,(max-width:1024px) 50vw,33vw"
       width={800}
       height={Math.round(800/((photoRatios as Record<string,number>)[p.id]||1.5))}
       alt={alt(p)} loading={i<3?"eager":"lazy"} decoding="async"
       fetchPriority={i===0?"high":"low"}
       draggable={false}/>
     </a>
     {(title||meta(p))&&<figcaption>
      {title&&<span className="chapter-page-title">{title}</span>}
      {meta(p)&&<span className="chapter-page-meta">{meta(p)}</span>}
     </figcaption>}
     <p className="chapter-page-actions">
      <a href={`/prints?photo=${encodeURIComponent(title||p.id)}`+
        `&id=${encodeURIComponent(p.id)}`}>Order a print</a>
     </p>
    </figure>})}
  </div>
  {photos.length===0&&<p className="bk-empty">
   No photographs in this chapter yet.</p>}
  <SiteFooter name={profile.name||"Sabrina Do"}
   instagramUrl={profile.instagramUrl}/>
 </main>;
}

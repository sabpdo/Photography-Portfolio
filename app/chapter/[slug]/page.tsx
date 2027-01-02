import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {cachedPublicContent} from "@/lib/cached-content";
import {protectPublicContent} from "@/lib/protected-content";
import {resolveChapter,chapterSlug} from "@/lib/chapter-route";
import {displayTitle,displayLocation} from "@/lib/metadata";
import HomeClient from "../../HomeClient";
import type {InitialContent} from "../../HomeClient";

export const revalidate=60;

async function load(slug:string){
 const content=protectPublicContent(await cachedPublicContent()) as InitialContent;
 const sec=content?resolveChapter(decodeURIComponent(slug),content.sections):null;
 return {content,sec};
}

export async function generateMetadata(
 {params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params;
 try{
  const {content,sec}=await load(slug);
  if(!sec)return {title:"Sabrina Do Photography"};
  const photos=(content?.photos||[]).filter(p=>p.sectionId===sec.id);
  const places=[...new Set(photos.map(p=>displayLocation(p)).filter(Boolean))].slice(0,4);
  const description=`${sec.title} — ${photos.length} photographs by Sabrina Do`+
   (places.length?`, including ${places.join(", ")}`:"")+".";
  const url=`/chapter/${chapterSlug(sec.title)}`;
  return {title:`${sec.title} — Sabrina Do Photography`,description,
   alternates:{canonical:url},
   openGraph:{title:`${sec.title} — Sabrina Do Photography`,description,
    type:"website",url,images:[{url:"/og-photo",width:1200,height:630,
     alt:"Sabrina Do Photography"}]},
   twitter:{card:"summary_large_image",
    title:`${sec.title} — Sabrina Do Photography`,description,
    images:["/og-photo"]}};
 }catch{return {title:"Sabrina Do Photography"}}
}

export default async function ChapterPage(
 {params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const {content,sec}=await load(slug).catch(()=>({content:null,sec:null}));
 if(!sec||!content)notFound();
 const photos=content.photos.filter(p=>p.sectionId===sec.id);
 const jsonLd={"@context":"https://schema.org","@type":"ImageGallery",
  name:sec.title,
  url:`https://sabrina-photography.vercel.app/chapter/${chapterSlug(sec.title)}`,
  author:{"@type":"Person",name:"Sabrina Do"},
  hasPart:photos.map(p=>({"@type":"Photograph",
   name:displayTitle(p)||sec.title,
   ...(displayLocation(p)?{contentLocation:displayLocation(p)}:{})}))};
 return <>
  <script type="application/ld+json"
   dangerouslySetInnerHTML={{__html:JSON.stringify(jsonLd)}}/>
  <HomeClient initial={content} initialChapterId={sec.id}/>
 </>;
}

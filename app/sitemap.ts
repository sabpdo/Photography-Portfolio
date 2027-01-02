import type {MetadataRoute} from "next";
import {cachedPublicContent} from "@/lib/cached-content";
import {chapterPath} from "@/lib/chapter-route";

export const revalidate=60; // admin edits also bust the tag
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const base="https://sabrina-photography.vercel.app";
 const urls:MetadataRoute.Sitemap=[
  {url:base,changeFrequency:"weekly",priority:1},
  {url:`${base}/prints`,changeFrequency:"monthly",priority:.7},
  {url:`${base}/contact`,changeFrequency:"monthly",priority:.6}];
 try{
  const content=await cachedPublicContent();
  const withPhotos=new Set(content.photos.map(p=>p.sectionId));
  for(const sec of content.sections)
   if(withPhotos.has(sec.id))
    urls.push({url:`${base}${chapterPath(sec,content.sections)}`,
     changeFrequency:"weekly",priority:.8});
 }catch{/* base urls still ship */}
 return urls;
}

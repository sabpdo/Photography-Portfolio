import type {Metadata} from "next";
import {cachedPublicContent} from "@/lib/cached-content";
import {protectPublicContent} from "@/lib/protected-content";
import {chapterPath} from "@/lib/chapter-route";
import {jsonLdScript} from "@/lib/json-ld";
import {headers} from "next/headers";
import HomeClient from "./HomeClient";
import type {InitialContent} from "./HomeClient";

export const revalidate=60;
export const metadata:Metadata={
 alternates:{canonical:"/"},
 description:"Landscape and wildlife photography by Sabrina Do, with portraits, street, and still life."};

export default async function Page(){
 let initial:InitialContent=null;
 try{initial=protectPublicContent(await cachedPublicContent()) as InitialContent}catch{initial=null}
 const withPhotos=new Set((initial?.photos||[]).map(p=>p.sectionId));
 const secs=(initial?.sections||[]).filter(s=>withPhotos.has(s.id));
 const jsonLd={
  "@context":"https://schema.org",
  "@graph":[
   {"@type":"Person",name:"Sabrina Do",
    url:"https://sabrina-photography.vercel.app",
    sameAs:["https://www.instagram.com/sabrinaa.do"],
    description:"Landscape and wildlife photographer; also portraits, street, and still life."},
   {"@type":"ImageGallery",name:"Sabrina Do Photography",
    url:"https://sabrina-photography.vercel.app",
    description:"Landscape and wildlife photography by Sabrina Do, with portraits, street, and still life.",
    hasPart:secs.map(s=>({"@type":"ImageGallery",name:s.title,
      url:`https://sabrina-photography.vercel.app${chapterPath(s,secs)}`}))}]};
 const nonce=(await headers()).get("x-nonce")||undefined;
 return <>
  <script type="application/ld+json" nonce={nonce}
   dangerouslySetInnerHTML={{__html:jsonLdScript(jsonLd)}}/>
  <HomeClient initial={initial}/>
 </>;
}

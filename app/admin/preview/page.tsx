import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {isAdmin} from "@/lib/auth";
import {getContent} from "@/lib/store";
import HomeClient from "../../HomeClient";
import type {InitialContent} from "../../HomeClient";

// Admin-only section preview: renders the public site exactly as if the
// chosen section were shown — in its real position among the public
// chapters, with only its visible (non-hidden) photos — without
// unhiding it. Other hidden sections and pool/hidden photos stay out,
// subtitles are blanked like public reads, and nothing here is cached
// or indexable. Signed-out visitors are sent to the admin login.
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Section preview — Sabrina Do Photography",
 robots:{index:false,follow:false}};

export default async function PreviewPage(
 {searchParams}:{searchParams:Promise<{section?:string}>}){
 if(!await isAdmin()) redirect("/admin");
 const {section}=await searchParams;
 const data=await getContent(true);
 const target=data.sections.find(s=>s.id===section);
 if(!target) redirect("/admin");
 const sections=data.sections
  .filter(s=>!s.hidden||s.id===target.id)
  .map(s=>({...s,subtitle:"",hidden:false}));
 const visibleIds=new Set(sections.map(s=>s.id));
 const photos=data.photos.filter(p=>!p.hidden&&!!p.sectionId&&
  visibleIds.has(p.sectionId));
 const initial={sections,photos,profile:data.profile} as unknown as InitialContent;
 return <HomeClient initial={initial}
  preview={{sectionId:target.id,title:target.title,
   hidden:!!target.hidden}}/>;
}

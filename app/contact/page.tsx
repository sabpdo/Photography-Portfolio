import {headers} from "next/headers";
import {cachedPublicContent} from "@/lib/cached-content";
import {protectPublicContent} from "@/lib/protected-content";
import {normalizeProfile} from "@/lib/profile";
import {obfuscateEmail} from "@/lib/email";
import {jsonLdScript} from "@/lib/json-ld";
import ContactClient from "./ContactClient";

// Server-rendered shell (profile in first HTML, email scrambled);
// only the form is a client component.
export const revalidate=60;
export default async function ContactPage(){
 const content=await cachedPublicContent().catch(()=>null);
 const rawProfile=(content as any)?.profile;
 const profile=normalizeProfile(
  protectPublicContent(content as any)?.profile);
 const nonce=(await headers()).get("x-nonce")||undefined;
 const jsonLd={"@context":"https://schema.org","@type":"ContactPage",
  name:"Contact — Sabrina Do Photography",
  url:"https://sabrina-photography.vercel.app/contact",
  about:{"@type":"Person",name:"Sabrina Do",
   url:"https://sabrina-photography.vercel.app",
   sameAs:profile.instagramUrl?[profile.instagramUrl]:[]}};
 return <>
  <script type="application/ld+json" nonce={nonce}
   dangerouslySetInnerHTML={{__html:jsonLdScript(jsonLd)}}/>
  <ContactClient profile={profile}
   scrambledEmail={obfuscateEmail(rawProfile?.email||"")}/>
 </>;
}

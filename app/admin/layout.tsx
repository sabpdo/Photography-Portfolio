import type {Metadata} from "next";
// Dynamic so Next stamps the per-request CSP nonce onto its scripts.
// As a static page the HTML carried no nonce and the middleware CSP
// (strict-dynamic) blocked every script — admin never hydrated and
// sat on "Loading your photos…" forever.
export const dynamic="force-dynamic";
// Private admin: never indexable, no social cards.
export const metadata:Metadata={
 title:"Photo admin — Sabrina Do Photography",
 description:"Private photo admin.",
 robots:{index:false,follow:false,noimageindex:true,
  googleBot:{index:false,follow:false,noimageindex:true}}};
export default function AdminLayout({children}:{children:React.ReactNode}){
 return children;
}

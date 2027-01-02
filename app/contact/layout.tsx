import type {Metadata} from "next";
export const metadata:Metadata={
 title:"Contact — Sabrina Do Photography",
 description:"Contact Sabrina Do about landscape, wildlife, portrait, street, and still life photography, prints, and licensing.",
 alternates:{canonical:"/contact"},
 openGraph:{title:"Contact — Sabrina Do Photography",
  description:"Send Sabrina Do a message about her photography, prints, or licensing.",
  type:"website",url:"/contact",
  images:[{url:"/og-photo",width:1200,height:630,
   alt:"Sabrina Do Photography"}]},
 twitter:{card:"summary_large_image",
  title:"Contact — Sabrina Do Photography",
  description:"Send Sabrina Do a message about her photography, prints, or licensing.",
  images:["/og-photo"]}};
export default function ContactLayout({children}:{children:React.ReactNode}){
 return children;
}

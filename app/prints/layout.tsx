import type {Metadata} from "next";
export const metadata:Metadata={
 title:"Prints & Licensing — Sabrina Do Photography",
 description:"Order a print or license a photograph by Sabrina Do — landscape, wildlife, portraits, street, and still life.",
 alternates:{canonical:"/prints"},
 openGraph:{title:"Prints & Licensing — Sabrina Do Photography",
  description:"Order a print or license a photograph by Sabrina Do.",
  type:"website",url:"/prints",
  images:[{url:"/og-photo",width:1200,height:630,alt:"Sabrina Do Photography"}]},
 twitter:{card:"summary_large_image",
  title:"Prints & Licensing — Sabrina Do Photography",
  description:"Order a print or license a photograph by Sabrina Do.",
  images:["/og-photo"]}};
export default function PrintsLayout({children}:{children:React.ReactNode}){
 return children;
}

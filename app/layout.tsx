import type {Metadata,Viewport} from "next";
export const metadata:Metadata={
 title:"Sabrina Do Photography",
 description:"Photography by Sabrina Do — travel, landscape, and everyday life, from Belize and Peru to Japan, France, and Italy. Based in New York.",
 openGraph:{title:"Sabrina Do Photography",type:"website",
  description:"Travel, landscape, and everyday-life photography by Sabrina Do, based in New York."},
 twitter:{card:"summary",title:"Sabrina Do Photography",
  description:"Travel, landscape, and everyday-life photography by Sabrina Do, based in New York."}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#FAF6EF"};
export default function L({children}:{children:React.ReactNode}){
 return <html lang="en"><body>{children}</body></html>}

import type {Metadata,Viewport} from "next";
import {Fraunces,Inter} from "next/font/google";
const serif=Fraunces({subsets:["latin"],weight:["400","500","600"],style:["normal","italic"],variable:"--font-serif",display:"swap"});
const sans=Inter({subsets:["latin"],variable:"--font-sans",display:"swap"});
export const metadata:Metadata={
 metadataBase:new URL("https://sabrina-photography.vercel.app"),
 title:"Sabrina Do Photography",
 description:"Landscape and wildlife photography by Sabrina Do, with portraits, street, and still life.",
 robots:{index:true,follow:true,noimageindex:true,
  googleBot:{index:true,follow:true,noimageindex:true}},
 applicationName:"SD Photography",
 manifest:"/manifest.webmanifest",
 appleWebApp:{capable:true,title:"SD Photography",statusBarStyle:"default"},
 icons:{icon:[{url:"/icon.svg?v=2",type:"image/svg+xml"},{url:"/favicon-32.png?v=2",sizes:"32x32",type:"image/png"},{url:"/icon-192.png?v=2",sizes:"192x192",type:"image/png"},{url:"/icon-512.png?v=2",sizes:"512x512",type:"image/png"}],apple:[{url:"/apple-touch-icon.png?v=2",sizes:"180x180",type:"image/png"}]},
 openGraph:{title:"Sabrina Do Photography",type:"website",url:"/",siteName:"Sabrina Do Photography",
  description:"Landscape and wildlife photography, with portraits, street, and still life.",
  images:[{url:"/og-photo",width:1200,height:630,alt:"Sabrina Do Photography"}]},
 twitter:{card:"summary_large_image",title:"Sabrina Do Photography",
  description:"Landscape and wildlife photography, with portraits, street, and still life.",
  images:["/og-photo"]}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#FAF6EF"};
export default function L({children}:{children:React.ReactNode}){
 return <html lang="en" className={`${serif.variable} ${sans.variable}`}>
  <body>{children}</body></html>}

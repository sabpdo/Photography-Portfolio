import type {Metadata} from "next";
// Private admin: never indexable, no social cards.
export const metadata:Metadata={
 title:"Photo admin — Sabrina Do Photography",
 description:"Private photo admin.",
 robots:{index:false,follow:false,noimageindex:true,
  googleBot:{index:false,follow:false,noimageindex:true}}};
export default function AdminLayout({children}:{children:React.ReactNode}){
 return children;
}

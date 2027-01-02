"use client";
import {useEffect,useState} from "react";

// Anti-scraping email link: the address arrives split and reversed
// from the server and is only assembled in the browser after mount,
// so the SSR HTML and public JSON contain no harvestable address.
// Without JS it degrades to a plain "Email" label (the form above
// it still works).
export default function EmailLink({scrambled,className,children}:
 {scrambled:string;className?:string;children?:React.ReactNode}){
 const [email,setEmail]=useState("");
 useEffect(()=>{
  if(scrambled)setEmail(scrambled.split("").reverse().join(""));
 },[scrambled]);
 if(!email)return <span className={className}>{children}Email</span>;
 return <a className={className} href={`mailto:${email}`}>
  {children}{email}</a>;
}

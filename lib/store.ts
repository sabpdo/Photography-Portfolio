
import {neon} from "@neondatabase/serverless";
import seed from "./seed.json";
export type Section={id:string;title:string;subtitle:string;sort:number};
export type Photo={id:string;sectionId:string;url:string;caption:string;location:string;date:string;sort:number};
export const dbUrl=()=>process.env.DATABASE_URL||process.env.POSTGRES_URL||"";
async function sql(){ if(!dbUrl()) return null; const s=neon(dbUrl());
 await s`CREATE TABLE IF NOT EXISTS sabrina_photo_sections(id text primary key,title text,subtitle text,sort int)`;
 await s`CREATE TABLE IF NOT EXISTS sabrina_photo_photos(id text primary key,section_id text,url text,caption text,location text,date text,sort int)`;
 return s; }
export async function getContent(){
 const s=await sql(); if(!s) return {...seed,configured:false};
 let secs=await s`SELECT * FROM sabrina_photo_sections ORDER BY sort`;
 let ph=await s`SELECT * FROM sabrina_photo_photos ORDER BY sort`;
 // Dec 26 2026: Sabrina said photos must ONLY be from her OG Wix. If DB still
 // holds only the old Wrapped/Instagram seed (no user uploads), replace it.
 if(ph.length&&ph.every((p:any)=>String(p.id).startsWith("seed-")||p.id==="og-hero")){
   await s`DELETE FROM sabrina_photo_photos`; await s`DELETE FROM sabrina_photo_sections`;
   secs=[]; ph=[];
 }
 if(!secs.length){ // seed once
   for(const x of seed.sections) await s`INSERT INTO sabrina_photo_sections VALUES(${x.id},${x.title},${x.subtitle},${x.sort}) ON CONFLICT DO NOTHING`;
   for(const p of seed.photos) await s`INSERT INTO sabrina_photo_photos VALUES(${p.id},${p.sectionId},${p.url},${p.caption},${p.location},${p.date},${p.sort}) ON CONFLICT DO NOTHING`;
   return {...seed,configured:true};
 }
 return {configured:true,sections:secs.map((x:any)=>({id:x.id,title:x.title,subtitle:x.subtitle,sort:x.sort})),
 photos:ph.map((p:any)=>({id:p.id,sectionId:p.section_id,url:p.url,caption:p.caption,location:p.location,date:p.date,sort:p.sort}))};
}
export async function mutate(action:string,p:any){
 const s=await sql(); if(!s) throw new Error("DATABASE_URL not set in Vercel — add Neon DATABASE_URL, redeploy.");
 if(action==="createSection") await s`INSERT INTO sabrina_photo_sections VALUES(${p.id},${p.title},${p.subtitle||""},${p.sort||99})`;
 if(action==="renameSection") await s`UPDATE sabrina_photo_sections SET title=${p.title},subtitle=${p.subtitle||""} WHERE id=${p.id}`;
 if(action==="deleteSection"){ await s`DELETE FROM sabrina_photo_photos WHERE section_id=${p.id}`; await s`DELETE FROM sabrina_photo_sections WHERE id=${p.id}`; }
 if(action==="reorderSections") for(const x of p.sections) await s`UPDATE sabrina_photo_sections SET sort=${x.sort} WHERE id=${x.id}`;
 if(action==="addPhoto") await s`INSERT INTO sabrina_photo_photos VALUES(${p.id},${p.sectionId},${p.url},${p.caption||""},${p.location||""},${p.date||""},${p.sort||99})`;
 if(action==="deletePhoto") await s`DELETE FROM sabrina_photo_photos WHERE id=${p.id}`;
 if(action==="updatePhoto") await s`UPDATE sabrina_photo_photos SET caption=${p.caption||""},location=${p.location||""},date=${p.date||""},section_id=${p.sectionId} WHERE id=${p.id}`;
 if(action==="reorderPhotos") for(const x of p.photos) await s`UPDATE sabrina_photo_photos SET sort=${x.sort},section_id=${x.sectionId} WHERE id=${x.id}`;
 return getContent();
}

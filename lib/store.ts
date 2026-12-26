
import {neon} from "@neondatabase/serverless";
import seed from "./seed.json";
export type Section={id:string;title:string;subtitle:string;sort:number};
export type Photo={id:string;sectionId:string;url:string;caption:string;location:string;date:string;sort:number;favorite?:boolean;hidden?:boolean};
export const dbUrl=()=>process.env.DATABASE_URL||process.env.POSTGRES_URL||"";
// Schema DDL runs once per server instance, not on every request.
let sqlReady:Promise<any>|null=null;
function sql(){ if(!dbUrl()) return Promise.resolve(null);
 if(!sqlReady){ const s=neon(dbUrl());
  sqlReady=(async()=>{
   await s`CREATE TABLE IF NOT EXISTS sabrina_photo_sections(id text primary key,title text,subtitle text,sort int)`;
   await s`CREATE TABLE IF NOT EXISTS sabrina_photo_photos(id text primary key,section_id text,url text,caption text,location text,date text,sort int)`;
   await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS favorite boolean DEFAULT false`;
   await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS hidden boolean DEFAULT false`;
   return s; })().catch(e=>{sqlReady=null;throw e}); }
 return sqlReady; }
export async function getContent(includeHidden=false){
 const s=await sql(); if(!s) return {...seed,configured:false};
 let secs=await s`SELECT * FROM sabrina_photo_sections ORDER BY sort`;
 let ph=await s`SELECT * FROM sabrina_photo_photos ORDER BY sort`;
 if(ph.length&&ph.every((p:any)=>String(p.id).startsWith("seed-")||p.id==="og-hero")){
   await s`DELETE FROM sabrina_photo_photos`; await s`DELETE FROM sabrina_photo_sections`;
   secs=[]; ph=[];
 }
 if(!secs.length){
   for(const x of seed.sections) await s`INSERT INTO sabrina_photo_sections VALUES(${x.id},${x.title},${x.subtitle},${x.sort}) ON CONFLICT DO NOTHING`;
   for(const p of seed.photos) await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort) VALUES(${p.id},${p.sectionId},${p.url},${p.caption},${p.location},${p.date},${p.sort}) ON CONFLICT DO NOTHING`;
   return {...seed,configured:true};
 }
 const photos=ph.map((p:any)=>({id:p.id,sectionId:p.section_id,url:p.url,caption:p.caption,location:p.location,date:p.date,sort:p.sort,favorite:!!p.favorite,hidden:!!p.hidden}));
 return {configured:true,sections:secs.map((x:any)=>({id:x.id,title:x.title,subtitle:x.subtitle,sort:x.sort})),
 photos:includeHidden?photos:photos.filter((p:any)=>!p.hidden)};
}
export async function mutate(action:string,p:any){
 const s=await sql(); if(!s) throw new Error("Saving isn't available right now. Please try again later.");
 const ids:string[]=Array.isArray(p?.ids)?p.ids:[];
 if(action==="createSection") await s`INSERT INTO sabrina_photo_sections VALUES(${p.id},${p.title},${p.subtitle||""},${p.sort||99})`;
 if(action==="renameSection") await s`UPDATE sabrina_photo_sections SET title=${p.title},subtitle=${p.subtitle||""} WHERE id=${p.id}`;
 if(action==="deleteSection"){ await s`DELETE FROM sabrina_photo_photos WHERE section_id=${p.id}`; await s`DELETE FROM sabrina_photo_sections WHERE id=${p.id}`; }
 if(action==="reorderSections") for(const x of p.sections) await s`UPDATE sabrina_photo_sections SET sort=${x.sort} WHERE id=${x.id}`;
 if(action==="addPhoto") await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort,favorite,hidden) VALUES(${p.id},${p.sectionId},${p.url},${p.caption||""},${p.location||""},${p.date||""},${p.sort||99},${!!p.favorite},${!!p.hidden})`;
 if(action==="deletePhoto") await s`DELETE FROM sabrina_photo_photos WHERE id=${p.id}`;
 if(action==="updatePhoto") await s`UPDATE sabrina_photo_photos SET caption=${p.caption||""},location=${p.location||""},date=${p.date||""},section_id=${p.sectionId},favorite=${!!p.favorite},hidden=${!!p.hidden} WHERE id=${p.id}`;
 if(action==="reorderPhotos") for(const x of p.photos) await s`UPDATE sabrina_photo_photos SET sort=${x.sort},section_id=${x.sectionId} WHERE id=${x.id}`;
 if(action==="bulkDelete") for(const id of ids) await s`DELETE FROM sabrina_photo_photos WHERE id=${id}`;
 if(action==="bulkMove") for(const id of ids) await s`UPDATE sabrina_photo_photos SET section_id=${p.sectionId} WHERE id=${id}`;
 if(action==="bulkCaption") for(const id of ids) await s`UPDATE sabrina_photo_photos SET caption=${p.caption||""} WHERE id=${id}`;
 if(action==="bulkLocation") for(const id of ids) await s`UPDATE sabrina_photo_photos SET location=${p.location||""} WHERE id=${id}`;
 if(action==="bulkFavorite") for(const id of ids) await s`UPDATE sabrina_photo_photos SET favorite=${!!p.favorite} WHERE id=${id}`;
 if(action==="bulkHidden") for(const id of ids) await s`UPDATE sabrina_photo_photos SET hidden=${!!p.hidden} WHERE id=${id}`;
 if(action==="duplicatePhotos"){
   for(const id of ids){
     const rows=await s`SELECT * FROM sabrina_photo_photos WHERE id=${id}`;
     const r=rows[0]; if(!r) continue;
     const mx=await s`SELECT COALESCE(MAX(sort),0) AS m FROM sabrina_photo_photos WHERE section_id=${r.section_id}`;
     await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort,favorite,hidden)
       VALUES(${crypto.randomUUID()},${r.section_id},${r.url},${r.caption?r.caption+" copy":"Copy"},${r.location||""},${r.date||""},${Number(mx[0].m)+1},${!!r.favorite},${!!r.hidden})`;
   }
 }
 if(action==="restorePhotos") for(const x of p.photos||[])
   await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort,favorite,hidden)
     VALUES(${x.id},${x.sectionId},${x.url},${x.caption||""},${x.location||""},${x.date||""},${x.sort||99},${!!x.favorite},${!!x.hidden}) ON CONFLICT DO NOTHING`;
 if(action==="setCover"){
   const rows=await s`SELECT * FROM sabrina_photo_photos WHERE section_id=${p.sectionId} ORDER BY sort`;
   const list=rows.filter((r:any)=>r.id!==p.id);
   const cover=rows.find((r:any)=>r.id===p.id);
   if(cover){ const ordered=[cover,...list];
     for(let i=0;i<ordered.length;i++) await s`UPDATE sabrina_photo_photos SET sort=${i} WHERE id=${ordered[i].id}`; }
 }
 return getContent(true);
}

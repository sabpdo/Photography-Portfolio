// Content queries/mutations over a tagged-template SQL function (Neon in
// production). Kept separate from lib/store.ts so the exact production logic
// can be exercised against a throwaway Postgres in tests.
//
// Pool rule: section_id IS NULL = unassigned/private pool. Public reads
// (includePrivate=false) exclude pool photos, hidden photos, and orphans
// whose section no longer exists.
import {filterPublicPhotos,publicSections,toSectionId} from "./pool";
import type {Photo,Section} from "./pool";
import {THEME_SECTIONS,THEME_ASSIGN,PLACE_OVERRIDES} from "./themes";
import {DEFAULT_PROFILE,normalizeProfile,mergeProfile} from "./profile";
import type {Profile} from "./profile";
import {PROFILE_PHOTO} from "./profile-photo";
// Client-safe default names the proxy path; server reads swap in the
// embedded bytes so /api/photo/__profile can serve them (and admin
// still sees the real default). Public payloads re-protect it.
// Contact address comes from the environment (CONTACT_EMAIL in
// Vercel) or the admin-saved profile — never from source, so the
// public repo carries no harvestable address.
export const serverDefaultProfile=():Profile=>
 ({...DEFAULT_PROFILE,profileImageUrl:PROFILE_PHOTO,
  email:(process.env.CONTACT_EMAIL||"").trim()});

export type Sql=(strings:TemplateStringsArray,...values:any[])=>Promise<any[]>;
export type Seed={sections:Section[];photos:Photo[]};
export type Content={configured:boolean;sections:Section[];photos:Photo[];profile:Profile};

// Name renames (Dec 29, 2026), applied to chapter titles and photo
// captions wherever they are seeded or stored. Ids never change, so
// existing links keep resolving (the router also aliases old names).
const NAME_RENAMES:Record<string,string>={"B&W":"Black & White",
 "In Lucca":"Lucca"};
const renamed=(v:string)=>NAME_RENAMES[String(v||"").trim()]||v;

export async function ensureSchema(s:Sql){
 await s`CREATE TABLE IF NOT EXISTS sabrina_photo_sections(id text primary key,title text,subtitle text,sort int)`;
 await s`CREATE TABLE IF NOT EXISTS sabrina_photo_photos(id text primary key,section_id text,url text,caption text,location text,date text,sort int)`;
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS favorite boolean DEFAULT false`;
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS hidden boolean DEFAULT false`;
 // Per-photo non-destructive crop (focal point + zoom), additive only.
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS crop_x double precision DEFAULT 50`;
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS crop_y double precision DEFAULT 50`;
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS crop_zoom double precision DEFAULT 1`;
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS alt_text text DEFAULT ''`;
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS camera text DEFAULT ''`;
 await s`ALTER TABLE sabrina_photo_photos ADD COLUMN IF NOT EXISTS exif text DEFAULT ''`;
 await s`ALTER TABLE sabrina_photo_sections ADD COLUMN IF NOT EXISTS cover_x double precision DEFAULT 50`;
 await s`ALTER TABLE sabrina_photo_sections ADD COLUMN IF NOT EXISTS cover_y double precision DEFAULT 50`;
 await s`ALTER TABLE sabrina_photo_sections ADD COLUMN IF NOT EXISTS cover_zoom double precision DEFAULT 1`;
 await s`ALTER TABLE sabrina_photo_sections ADD COLUMN IF NOT EXISTS hidden boolean DEFAULT false`;
 await s`CREATE TABLE IF NOT EXISTS sabrina_photo_settings(key text primary key,value text)`;
 await s`CREATE TABLE IF NOT EXISTS sabrina_photo_inquiries(id text primary key,kind text,name text,email text,topic text,message text,photo_id text,photo_caption text,print_size text,created_at timestamptz DEFAULT now())`;
 // Blob originals queued for permanent deletion after the admin
 // delete-undo grace period (see queueBlobDeletes below).
 await s`CREATE TABLE IF NOT EXISTS sabrina_photo_pending_blob_deletes(url text primary key,delete_after timestamptz NOT NULL)`;
}

const mapPhoto=(p:any):Photo=>({id:p.id,sectionId:toSectionId(p.section_id),url:p.url,
 caption:p.caption,location:p.location,date:p.date,sort:p.sort,
 favorite:!!p.favorite,hidden:!!p.hidden,
 altText:p.alt_text||"",camera:p.camera||"",exif:p.exif||"",
 cropX:p.crop_x??50,cropY:p.crop_y??50,cropZoom:p.crop_zoom??1});
const clampCropVal=(v:any,lo:number,hi:number,fallback:number)=>{
 const n=Number(v);return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):fallback};
const cropOf=(p:any)=>({x:clampCropVal(p?.cropX??p?.x,0,100,50),
 y:clampCropVal(p?.cropY??p?.y,0,100,50),
 zoom:clampCropVal(p?.cropZoom??p?.zoom,1,2.5,1)});
const mapSection=(x:any):Section=>({id:x.id,title:x.title,subtitle:x.subtitle,sort:x.sort,
 coverX:x.cover_x??50,coverY:x.cover_y??50,coverZoom:x.cover_zoom??1,
 hidden:!!x.hidden});

async function readProfile(s:Sql,prefetched?:string|null):Promise<Profile>{
 try{
  const raw=prefetched!==undefined?prefetched:
   (await s`SELECT value FROM sabrina_photo_settings WHERE key='profile'`)[0]?.value;
  if(raw)return normalizeProfile(JSON.parse(raw||"{}"));
 }catch{/* settings table not created yet: defaults */}
 return serverDefaultProfile()}
const markInitialized=async(s:Sql)=>{
 try{await s`INSERT INTO sabrina_photo_settings(key,value)
   VALUES('content_initialized','1') ON CONFLICT(key) DO NOTHING`}catch{}};
// A picked existing photo resolves by id at read time: if it has since
// been pooled, hidden, or deleted, the public About falls back to its
// automatic image instead of leaking a private photo. Admin keeps the
// URL snapshot so the editor can still show what was picked.
function resolveProfile(profile:Profile,photos:Photo[],sections:Section[],
 includePrivate:boolean):Profile{
 const out={...profile};
 if(!out.email)out.email=serverDefaultProfile().email;
 const pubIds=new Set(sections.filter(x=>!x.hidden).map(x=>x.id));
 const resolve=(photoId:string,url:string)=>{
  if(!photoId)return url;
  const ph=photos.find(x=>x.id===photoId);
  if(ph&&ph.sectionId&&!ph.hidden&&pubIds.has(ph.sectionId))return ph.url;
  return includePrivate?url:""};
 out.aboutImageUrl=resolve(out.aboutImagePhotoId,out.aboutImageUrl);
 out.profileImageUrl=resolve(out.profileImagePhotoId,out.profileImageUrl);
 if(out.profileImageUrl==="/api/photo/__profile")
   out.profileImageUrl=PROFILE_PHOTO;
 return out}

// Public reads (includePrivate=false) are read-only: they never seed,
// migrate, rename, or otherwise write to the database. Seeding and the
// one-time migrations below run only on admin reads/mutations, where a
// signed-in visit is already a write-capable context. A fresh database
// therefore serves the bundled seed from memory until Sabrina first
// opens admin, instead of every public visitor racing to insert it.
export async function getContentWith(s:Sql,seed:Seed,includePrivate=false):Promise<Content>{
 const readOnly=!includePrivate;
 let secs=await s`SELECT * FROM sabrina_photo_sections ORDER BY sort`;
 let ph=await s`SELECT * FROM sabrina_photo_photos ORDER BY section_id NULLS LAST,sort`;
 // Once content exists (or ever existed), an empty section list is
 // Sabrina's choice — deleting every section must not resurrect
 // the seed portfolio. The flag is set on first sight of real
 // content; pooled photos or a saved profile also prove this is
 // not a fresh database.
 let profileRaw:string|null=null,initialized=false;
 try{
  const rows=await s`SELECT key,value FROM sabrina_photo_settings
    WHERE key IN ('profile','content_initialized')`;
  for(const r of rows){
   if(r.key==="profile")profileRaw=r.value;
   if(r.key==="content_initialized")initialized=true;
  }
 }catch{/* settings table not created yet */}
 if(secs.length&&!initialized){initialized=true;if(!readOnly)await markInitialized(s)}
 let forceSeed=false;
 if(ph.length&&ph.every((p:any)=>String(p.id).startsWith("seed-")||p.id==="og-hero")){
   if(!readOnly){
     await s`DELETE FROM sabrina_photo_photos`; await s`DELETE FROM sabrina_photo_sections`;}
   secs=[]; ph=[]; forceSeed=true;
 }
 // One-time recategorization (Dec 27, 2026): place chapters -> mood/theme
 // chapters, places kept on each photo's location. Idempotent: runs only
 // while old chapters exist and theme chapters don't. Pool photos
 // (section_id NULL) are never touched; an old chapter is deleted only
 // once empty, so nothing can be lost. Revert map:
 // (the local backup JSON is gitignored: it held original URLs).
 const OLD_CHAPTERS=["japan","belize","france","peru","italy","machu-picchu",
   "hawaii","jamaica","florida","socal","miscellaneous"];
 if(!readOnly&&secs.some((x:any)=>OLD_CHAPTERS.includes(x.id))&&
    !secs.some((x:any)=>x.id==="coastlines")){
   for(const t of THEME_SECTIONS)
     await s`INSERT INTO sabrina_photo_sections(id,title,subtitle,sort)
       VALUES(${t.id},${t.title},${t.subtitle},${t.sort}) ON CONFLICT DO NOTHING`;
   const locOf=new Map(ph.map((p:any)=>[p.id,p.location]));
   for(const [tid,ids] of Object.entries(THEME_ASSIGN))
     for(let i=0;i<ids.length;i++){
       const id=ids[i];
       const loc=PLACE_OVERRIDES[id]||
         (locOf.get(id)==="Miscellaneous"?"":locOf.get(id)||"");
       await s`UPDATE sabrina_photo_photos SET section_id=${tid},sort=${i},
         location=${loc} WHERE id=${id} AND section_id IS NOT NULL`;
     }
   // Anything not in the assignment map (e.g. uploaded to an old chapter
   // after the backup, or hidden there) lands in Details with its flags
   // intact rather than keeping an empty place chapter alive.
   for(const old of OLD_CHAPTERS)
     await s`UPDATE sabrina_photo_photos SET section_id='details',
       sort=sort+1000 WHERE section_id=${old}`;
   for(const old of OLD_CHAPTERS){
     const left=await s`SELECT id FROM sabrina_photo_photos
       WHERE section_id=${old} LIMIT 1`;
     if(!left.length)
       await s`DELETE FROM sabrina_photo_sections WHERE id=${old}`;
   }
   secs=await s`SELECT * FROM sabrina_photo_sections ORDER BY sort`;
   ph=await s`SELECT * FROM sabrina_photo_photos ORDER BY section_id NULLS LAST,sort`;
 }
 if(!secs.length){
   if(!forceSeed&&(initialized||ph.length||profileRaw)){
     // Deliberately empty: no sections. Pool photos stay admin-only;
     // public reads filter to nothing.
     const photos=ph.map(mapPhoto);
     const profile=resolveProfile(await readProfile(s,profileRaw),
       photos,[],includePrivate);
     return {configured:true,sections:[],profile,
       photos:includePrivate?photos:[]};
   }
   if(!readOnly)await markInitialized(s);
   const seedSections=seed.sections.map(x=>({...x,title:renamed(x.title)}));
   // Seed metadata ships without photo URLs (public repo: original
   // Wix URLs would bypass the 1600px proxy). URL-less seed photos
   // are skipped; a fresh database starts with empty chapters and
   // Sabrina imports photos in admin. Production content is in Neon.
   const seedPhotos=seed.photos.filter(p=>p.url)
     .map(p=>({...p,caption:renamed(p.caption)}));
   if(!readOnly){
     for(const x of seedSections) await s`INSERT INTO sabrina_photo_sections(id,title,subtitle,sort) VALUES(${x.id},${x.title},${x.subtitle},${x.sort}) ON CONFLICT DO NOTHING`;
     for(const p of seedPhotos) await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort) VALUES(${p.id},${toSectionId(p.sectionId)},${p.url},${p.caption},${p.location},${p.date},${p.sort}) ON CONFLICT DO NOTHING`;}
   const allSections=seedSections.map(x=>({...x,
     subtitle:includePrivate?x.subtitle:""}));
   const sections=includePrivate?allSections:publicSections(allSections);
   const photos=seedPhotos.map(p=>({...p,altText:p.altText||"",camera:p.camera||"",exif:p.exif||"",sectionId:toSectionId(p.sectionId),
     cropX:p.cropX??50,cropY:p.cropY??50,cropZoom:p.cropZoom??1}));
   return {configured:true,sections,profile:serverDefaultProfile(),
     photos:includePrivate?photos:filterPublicPhotos(photos,allSections)};
 }
 // Sabrina's Dec 28, 2026 metadata corrections. Exact-id, idempotent:
 // each update runs only while the old value is still present, and the
 // in-memory row is updated too so this response already reflects it.
 const fixes=[
   {id:"wix-france-6",field:"location",from:"France",to:"Antwerp, Belgium"},
   {id:"wix-machu-picchu-6",field:"caption",from:"Up and Close",to:"Up Close"},
   {id:"wix-italy-15",field:"location",from:"Lucca, Italy",to:"Italy"},
   // Generic placeholders and duplicate titles renamed from the image
   // itself (Dec 28, 2026). One of each duplicate keeps its title.
   {id:"wix-florida-3",field:"caption",from:"Florida 3",to:"Folded Light"},
   {id:"wix-florida-1",field:"caption",from:"Florida 1",to:"Steel and Sky"},
   {id:"wix-florida-4",field:"caption",from:"Florida 4",to:"Under the Balcony"},
   {id:"wix-florida-9",field:"caption",from:"Florida 9",to:"The Banquet"},
   {id:"wix-florida-6",field:"caption",from:"Florida 6",to:"The Drawing Room"},
   {id:"wix-florida-8",field:"caption",from:"Florida 8",to:"Lamplight"},
   {id:"wix-florida-11",field:"caption",from:"Florida 11",to:"Gilded Chairs"},
   {id:"wix-socal-23",field:"caption",from:"SoCal 23",to:"Chasing Light"},
   {id:"wix-machu-picchu-3",field:"caption",from:"Machu Picchu",to:"Morning at Machu Picchu"},
   {id:"wix-socal-3",field:"caption",from:"The Arc",to:"Arc at Dusk"},
   {id:"wix-hawaii-2",field:"caption",from:"Weathering the Storm",to:"The Lone Tree"},
   {id:"wix-hawaii-3",field:"caption",from:"Weathering the Storm",to:"Driftwood Shore"},
   {id:"wix-socal-13",field:"caption",from:"Flight",to:"In Formation"},
   {id:"wix-machu-picchu-7",field:"caption",from:"Peace",to:"Above the Clouds"},
 ] as const;
 for(const f of fixes){
   const row=ph.find((x:any)=>x.id===f.id);
   if(row&&row[f.field]===f.from){
     if(!readOnly){
       if(f.field==="caption")
         await s`UPDATE sabrina_photo_photos SET caption=${f.to} WHERE id=${f.id}`;
       else
         await s`UPDATE sabrina_photo_photos SET location=${f.to} WHERE id=${f.id}`;}
     row[f.field]=f.to;
   }
 }
 const golden=secs.find((x:any)=>x.id==="golden-hour");
 if(golden&&golden.title==="Golden Hour"){
   if(!readOnly)await s`UPDATE sabrina_photo_sections
     SET title='Golden Hour & Night' WHERE id='golden-hour'`;
   golden.title="Golden Hour & Night";
 }
 // NAME_RENAMES against stored rows: exact old value only, so each
 // update runs once and then never again. A chapter is renamed only
 // when no other chapter already carries the new name, so this can
 // never leave two chapters sharing one name (name links would be
 // ambiguous). In-memory rows are updated too, so this response
 // already shows the new names.
 for(const [from,to] of Object.entries(NAME_RENAMES)){
   const sec=secs.find((x:any)=>String(x.title||"").trim()===from);
   if(sec&&!secs.some((x:any)=>x.id!==sec.id&&
       String(x.title||"").trim().toLowerCase()===to.toLowerCase())){
     if(!readOnly)await s`UPDATE sabrina_photo_sections SET title=${to} WHERE id=${sec.id}`;
     sec.title=to;
   }
   for(const row of ph.filter((x:any)=>String(x.caption||"").trim()===from)){
     if(!readOnly)await s`UPDATE sabrina_photo_photos SET caption=${to} WHERE id=${row.id}`;
     row.caption=to;
   }
 }
 const allSections=secs.map(mapSection)
   .map(x=>includePrivate?x:{...x,subtitle:""});
 const sections=includePrivate?allSections:publicSections(allSections);
 const photos=ph.map(mapPhoto);
 const profile=resolveProfile(await readProfile(s,profileRaw),photos,
   allSections,includePrivate);
 return {configured:true,sections,profile,
   photos:includePrivate?photos:filterPublicPhotos(photos,allSections)};
}

// Resolve a client-supplied section reference: pool sentinel/empty -> null,
// a real section id -> itself, anything unknown -> null (pool) so a bad id
// can never create a publicly-visible orphan.
async function validSectionId(s:Sql,id:unknown):Promise<string|null>{
 const sid=toSectionId(id);
 if(!sid)return null;
 const rows=await s`SELECT id FROM sabrina_photo_sections WHERE id=${sid}`;
 return rows.length?sid:null;
}
async function nextSort(s:Sql,sectionId:string|null):Promise<number>{
 const rows=await s`SELECT COALESCE(MAX(sort),-1) AS m FROM sabrina_photo_photos
   WHERE section_id IS NOT DISTINCT FROM ${sectionId}`;
 return Number(rows[0].m)+1;
}

// ---- Admin mutation validation -------------------------------------
// Every action is whitelisted and its payload shape-checked before
// any SQL runs, so a malformed or hostile payload fails as a clean
// 400 instead of half-applying or 500ing mid-batch.
export class MutationError extends Error{}
const ACTIONS=new Set(["createSection","renameSection","updateSubtitle",
 "updateCoverCrop","deleteSection","setSectionHidden","reorderSections",
 "addPhoto","deletePhoto","updatePhoto","updatePhotoCrop","reorderPhotos",
 "bulkDelete","bulkMove","bulkRename","bulkCaption","bulkLocation",
 "bulkFavorite","bulkHidden","duplicatePhotos","restorePhotos","setCover",
 "updateProfile"]);
const bad=(m:string):never=>{throw new MutationError(m)};
const isId=(v:any)=>typeof v==="string"&&v.length>=1&&v.length<=160&&
 /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(v);
const reqId=(v:any,label="id")=>{if(!isId(v))bad(`Invalid ${label}.`);return v as string};
const optStr=(v:any,max:number,label:string)=>{
 if(v===undefined||v===null)return;
 if(typeof v!=="string"||v.length>max)bad(`Invalid ${label}.`)};
const optBool=(v:any,label:string)=>{
 if(v!==undefined&&typeof v!=="boolean")bad(`Invalid ${label}.`)};
const optNum=(v:any,label:string)=>{
 if(v!==undefined&&v!==null&&!Number.isFinite(Number(v)))
  bad(`Invalid ${label}.`)};
const idList=(v:any)=>{
 if(!Array.isArray(v)||v.length>500)bad("Invalid photo list.");
 for(const id of v)reqId(id,"photo id");return v as string[]};
export const isBlobUrl=(u:any)=>typeof u==="string"&&
 /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//.test(u);
const reqPhotoUrl=(v:any)=>{
 if(typeof v!=="string"||v.length>2000)bad("Invalid photo URL.");
 let u:URL;try{u=new URL(v)}catch{bad("Invalid photo URL.")}
 if(u!.protocol!=="https:"||
    !(u!.host==="static.wixstatic.com"||isBlobUrl(v)))
  bad("Photo URL host is not allowed.");
 return v as string};
function validatePhotoFields(p:any){
 optStr(p.caption,500,"caption");optStr(p.location,300,"location");
 optStr(p.date,60,"date");optStr(p.altText,1000,"alt text");
 optStr(p.camera,300,"camera");optStr(p.exif,500,"EXIF");
 optBool(p.favorite,"favorite");optBool(p.hidden,"hidden");
 optNum(p.cropX,"crop");optNum(p.cropY,"crop");optNum(p.cropZoom,"crop");
 optNum(p.sort,"sort");
 if(p.sectionId!==undefined&&p.sectionId!==null&&p.sectionId!==""&&
    p.sectionId!=="__pool__")reqId(p.sectionId,"section id");
}
export function validateMutation(action:string,p:any){
 if(!ACTIONS.has(action))bad("Unknown action.");
 if(!p||typeof p!=="object"||Array.isArray(p))bad("Invalid payload.");
 switch(action){
  case "createSection":
   reqId(p.id,"section id");optStr(p.title,300,"title");
   if(!String(p.title||"").trim())bad("Section title is required.");
   optStr(p.subtitle,500,"subtitle");optNum(p.sort,"sort");break;
  case "renameSection":
   reqId(p.id,"section id");optStr(p.title,300,"title");
   if(!String(p.title||"").trim())bad("Section title is required.");
   optStr(p.subtitle,500,"subtitle");break;
  case "updateSubtitle":
   reqId(p.id,"section id");optStr(p.subtitle,500,"subtitle");break;
  case "updateCoverCrop":
   reqId(p.id,"section id");
   optNum(p.x,"crop");optNum(p.y,"crop");optNum(p.zoom,"crop");break;
  case "deleteSection":reqId(p.id,"section id");break;
  case "setSectionHidden":
   reqId(p.id,"section id");optBool(p.hidden,"hidden");break;
  case "reorderSections":{
   if(!Array.isArray(p.sections)||p.sections.length>200)
    bad("Invalid section list.");
   for(const x of p.sections){reqId(x?.id,"section id");optNum(x?.sort,"sort")}
   break}
  case "addPhoto":
   reqId(p.id,"photo id");reqPhotoUrl(p.url);validatePhotoFields(p);break;
  case "deletePhoto":reqId(p.id,"photo id");break;
  case "updatePhoto":
   reqId(p.id,"photo id");validatePhotoFields(p);break;
  case "updatePhotoCrop":
   reqId(p.id,"photo id");
   optNum(p.cropX,"crop");optNum(p.cropY,"crop");optNum(p.cropZoom,"crop");
   break;
  case "reorderPhotos":{
   if(!Array.isArray(p.photos)||p.photos.length>2000)
    bad("Invalid photo list.");
   for(const x of p.photos){reqId(x?.id,"photo id");optNum(x?.sort,"sort");
    if(x?.sectionId!==undefined&&x?.sectionId!==null&&x?.sectionId!==""&&
       x?.sectionId!=="__pool__")reqId(x.sectionId,"section id")}
   break}
  case "bulkDelete":case "duplicatePhotos":idList(p.ids);break;
  case "bulkMove":
   idList(p.ids);
   if(p.sectionId!==undefined&&p.sectionId!==null&&p.sectionId!==""&&
      p.sectionId!=="__pool__")reqId(p.sectionId,"section id");
   break;
  case "bulkRename":{
   if(!Array.isArray(p.items)||p.items.length>500)bad("Invalid rename list.");
   for(const x of p.items){reqId(x?.id,"photo id");
    optStr(x?.caption,500,"caption")}
   break}
  case "bulkCaption":idList(p.ids);optStr(p.caption,500,"caption");break;
  case "bulkLocation":idList(p.ids);optStr(p.location,300,"location");break;
  case "bulkFavorite":idList(p.ids);optBool(p.favorite,"favorite");break;
  case "bulkHidden":idList(p.ids);optBool(p.hidden,"hidden");break;
  case "restorePhotos":{
   if(!Array.isArray(p.photos)||p.photos.length>500)
    bad("Invalid photo list.");
   for(const x of p.photos){reqId(x?.id,"photo id");
    reqPhotoUrl(x?.url);validatePhotoFields(x)}
   break}
  case "setCover":
   reqId(p.id,"photo id");reqId(p.sectionId,"section id");break;
  case "updateProfile":{
   const prof=p.profile??p;
   if(!prof||typeof prof!=="object"||Array.isArray(prof))
    bad("Invalid profile.");
   break}
 }
}

// Queue Blob originals for permanent deletion once nothing references
// them. Deletion is deferred past the admin undo window (12s UI,
// 15 min here): undo/restore cancels the queue entry. Wix originals
// are not ours to delete and are never queued.
const BLOB_GRACE_MINUTES=15;
async function queueBlobDeletes(s:Sql,urls:string[]){
 for(const url of [...new Set(urls)]){
  if(!isBlobUrl(url))continue;
  const refs=await s`SELECT id FROM sabrina_photo_photos
    WHERE url=${url} LIMIT 1`;
  if(refs.length)continue;
  const prof=await s`SELECT value FROM sabrina_photo_settings
    WHERE key='profile'`;
  if(prof.length&&String(prof[0].value||"").includes(url))continue;
  try{await s`INSERT INTO sabrina_photo_pending_blob_deletes
    (url,delete_after)
    VALUES(${url},now()+(${BLOB_GRACE_MINUTES}||' minutes')::interval)
    ON CONFLICT(url) DO UPDATE SET delete_after=EXCLUDED.delete_after`;
  }catch{/* table arrives with ensureSchema; never block the delete */}
 }
}
async function cancelBlobDeletes(s:Sql,urls:string[]){
 for(const url of [...new Set(urls)]){
  if(!isBlobUrl(url))continue;
  try{await s`DELETE FROM sabrina_photo_pending_blob_deletes
    WHERE url=${url}`}catch{}
 }
}

export async function mutateWith(s:Sql,seed:Seed,action:string,p:any):Promise<Content>{
 validateMutation(action,p);
 const ids:string[]=Array.isArray(p?.ids)?p.ids:[];
 if(action==="createSection"){await markInitialized(s);
   await s`INSERT INTO sabrina_photo_sections(id,title,subtitle,sort) VALUES(${p.id},${String(p.title).slice(0,160)},${String(p.subtitle||"").slice(0,240)},${Math.round(Number(p.sort)||99)}) ON CONFLICT DO NOTHING`;}
 if(action==="renameSection"){
   if(p.subtitle!==undefined)
     await s`UPDATE sabrina_photo_sections SET title=${String(p.title).slice(0,160)},subtitle=${String(p.subtitle||"").slice(0,240)} WHERE id=${p.id}`;
   else
     await s`UPDATE sabrina_photo_sections SET title=${String(p.title).slice(0,160)} WHERE id=${p.id}`;}
 if(action==="updateSubtitle") await s`UPDATE sabrina_photo_sections SET subtitle=${String(p.subtitle||"").slice(0,240)} WHERE id=${p.id}`;
 if(action==="updateCoverCrop"){
   const cx=Math.min(100,Math.max(0,Number(p.x)||50));
   const cy=Math.min(100,Math.max(0,Number(p.y)||50));
   const cz=Math.min(2.5,Math.max(1,Number(p.zoom)||1));
   await s`UPDATE sabrina_photo_sections SET cover_x=${cx},cover_y=${cy},cover_zoom=${cz} WHERE id=${p.id}`; }
 if(action==="deleteSection"){
   // Photos are not destroyed with their section: they move to the private
   // pool (appended after anything already pooled, order preserved).
   const offset=await nextSort(s,null);
   await s`UPDATE sabrina_photo_photos SET section_id=NULL,sort=sort+${offset}
     WHERE section_id=${p.id}`;
   await s`DELETE FROM sabrina_photo_sections WHERE id=${p.id}`;
   await markInitialized(s); }
 if(action==="setSectionHidden"&&p.hidden!==undefined)
   await s`UPDATE sabrina_photo_sections SET hidden=${!!p.hidden} WHERE id=${p.id}`;
 if(action==="reorderSections") for(const x of p.sections) await s`UPDATE sabrina_photo_sections SET sort=${Math.round(Number(x.sort)||0)} WHERE id=${x.id}`;
 if(action==="addPhoto"){
   const sid=await validSectionId(s,p.sectionId);
   const sort=p.sort??await nextSort(s,sid);
   // ON CONFLICT DO NOTHING: the admin upload flow retries with the same
   // photo id, so a retry after a lost response can't duplicate or crash.
   const c=cropOf(p);
   await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort,favorite,hidden,crop_x,crop_y,crop_zoom,alt_text,camera,exif) VALUES(${p.id},${sid},${p.url},${String(p.caption||"").slice(0,240)},${String(p.location||"").slice(0,160)},${String(p.date||"").slice(0,40)},${sort},${!!p.favorite},${!!p.hidden},${c.x},${c.y},${c.zoom},${String(p.altText||"").slice(0,500)},${String(p.camera||"").slice(0,160)},${String(p.exif||"").slice(0,240)}) ON CONFLICT DO NOTHING`;
   await cancelBlobDeletes(s,[p.url]); }
 if(action==="deletePhoto"){
   const rows=await s`SELECT url FROM sabrina_photo_photos WHERE id=${p.id}`;
   await s`DELETE FROM sabrina_photo_photos WHERE id=${p.id}`;
   await queueBlobDeletes(s,rows.map((r:any)=>r.url)); }
 if(action==="updatePhoto"){
   // Partial payloads preserve absent fields: only keys actually
   // sent change. (Previously a caption-only update pooled the
   // photo and cleared location/date/favorite/hidden.)
   const existing=(await s`SELECT * FROM sabrina_photo_photos WHERE id=${p.id}`)[0]||{};
   const sid=p.sectionId!==undefined?await validSectionId(s,p.sectionId)
     :toSectionId(existing.section_id);
   const caption=String(p.caption??existing.caption??"").slice(0,240);
   const location=String(p.location??existing.location??"").slice(0,160);
   const date=String(p.date??existing.date??"").slice(0,40);
   const favorite=p.favorite!==undefined?!!p.favorite:!!existing.favorite;
   const hidden=p.hidden!==undefined?!!p.hidden:!!existing.hidden;
   const altText=String(p.altText??existing.alt_text??"").slice(0,500);
   const camera=String(p.camera??existing.camera??"").slice(0,160);
   const exif=String(p.exif??existing.exif??"").slice(0,240);
   if(p.cropX!==undefined||p.cropY!==undefined||p.cropZoom!==undefined){
     const c=cropOf(p);
     await s`UPDATE sabrina_photo_photos SET caption=${caption},location=${location},date=${date},section_id=${sid},favorite=${favorite},hidden=${hidden},crop_x=${c.x},crop_y=${c.y},crop_zoom=${c.zoom},alt_text=${altText},camera=${camera},exif=${exif} WHERE id=${p.id}`;
   }else
     await s`UPDATE sabrina_photo_photos SET caption=${caption},location=${location},date=${date},section_id=${sid},favorite=${favorite},hidden=${hidden},alt_text=${altText},camera=${camera},exif=${exif} WHERE id=${p.id}`; }
 if(action==="updatePhotoCrop"){
   const c=cropOf(p);
   await s`UPDATE sabrina_photo_photos SET crop_x=${c.x},crop_y=${c.y},crop_zoom=${c.zoom} WHERE id=${p.id}`; }
 if(action==="reorderPhotos"){
   // One call per list (a section, or the pool with sectionId null). This is
   // also how drags between lists persist: the destination list is rewritten
   // with the moved photo included, the source list without it.
   const cache=new Map<string,string|null>();
   for(const x of p.photos){
     const key=String(x.sectionId??"");
     if(!cache.has(key))cache.set(key,await validSectionId(s,x.sectionId));
     await s`UPDATE sabrina_photo_photos SET sort=${Math.round(Number(x.sort)||0)},section_id=${cache.get(key)} WHERE id=${x.id}`; } }
 if(action==="bulkDelete"){
   const urls:string[]=[];
   for(const id of ids){
     const rows=await s`SELECT url FROM sabrina_photo_photos WHERE id=${id}`;
     if(rows.length)urls.push(rows[0].url);
     await s`DELETE FROM sabrina_photo_photos WHERE id=${id}`; }
   await queueBlobDeletes(s,urls); }
 if(action==="bulkMove"){
   const sid=await validSectionId(s,p.sectionId);
   let sort=await nextSort(s,sid);
   for(const id of ids) await s`UPDATE sabrina_photo_photos SET section_id=${sid},sort=${sort++} WHERE id=${id}`; }
 if(action==="bulkRename"){
   // Batch rename: explicit id -> caption pairs computed client-side from
   // a pattern; captions only, nothing else about the photos changes.
   for(const item of p.items||[])
     await s`UPDATE sabrina_photo_photos SET caption=${String(item.caption||"").slice(0,240)} WHERE id=${item.id}`; }
 if(action==="bulkCaption"&&p.caption!==undefined) for(const id of ids) await s`UPDATE sabrina_photo_photos SET caption=${String(p.caption||"").slice(0,240)} WHERE id=${id}`;
 if(action==="bulkLocation"&&p.location!==undefined) for(const id of ids) await s`UPDATE sabrina_photo_photos SET location=${String(p.location||"").slice(0,160)} WHERE id=${id}`;
 if(action==="bulkFavorite"&&p.favorite!==undefined) for(const id of ids) await s`UPDATE sabrina_photo_photos SET favorite=${!!p.favorite} WHERE id=${id}`;
 if(action==="bulkHidden"&&p.hidden!==undefined) for(const id of ids) await s`UPDATE sabrina_photo_photos SET hidden=${!!p.hidden} WHERE id=${id}`;
 if(action==="duplicatePhotos"){
   // Copy/paste: targetSectionId present (a section id, or null for the
   // pool) pastes copies there; absent duplicates in place. keepCaption
   // pastes keep the original caption instead of appending " copy".
   const hasTarget=p&&"targetSectionId" in p;
   const target=hasTarget?await validSectionId(s,p.targetSectionId):undefined;
   for(const id of ids){
     const rows=await s`SELECT * FROM sabrina_photo_photos WHERE id=${id}`;
     const r=rows[0]; if(!r) continue;
     const sid=target===undefined?toSectionId(r.section_id):target;
     const sort=await nextSort(s,sid);
     // A copy pasted from the pool into a section shows on the site; a copy
     // of a hidden section photo stays hidden, as does anything pooled.
     const hidden=sid===null?!!r.hidden:(r.section_id===null?false:!!r.hidden);
     const caption=p.keepCaption?(r.caption||""):(r.caption?r.caption+" copy":"Copy");
     await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort,favorite,hidden,crop_x,crop_y,crop_zoom,alt_text,camera,exif)
       VALUES(${crypto.randomUUID()},${sid},${r.url},${caption},${r.location||""},${r.date||""},${sort},${!!r.favorite},${hidden},${r.crop_x??50},${r.crop_y??50},${r.crop_zoom??1},${r.alt_text||""},${r.camera||""},${r.exif||""})`;
   }
 }
 if(action==="restorePhotos") for(const x of p.photos||[]){
   const sid=await validSectionId(s,x.sectionId);
   const c=cropOf(x);
   await s`INSERT INTO sabrina_photo_photos(id,section_id,url,caption,location,date,sort,favorite,hidden,crop_x,crop_y,crop_zoom,alt_text,camera,exif)
     VALUES(${x.id},${sid},${x.url},${String(x.caption||"").slice(0,240)},${String(x.location||"").slice(0,160)},${String(x.date||"").slice(0,40)},${Math.round(Number(x.sort??99))||0},${!!x.favorite},${!!x.hidden},${c.x},${c.y},${c.zoom},${String(x.altText||"").slice(0,500)},${String(x.camera||"").slice(0,160)},${String(x.exif||"").slice(0,240)}) ON CONFLICT DO NOTHING`;
   await cancelBlobDeletes(s,[x.url]); }
 if(action==="setCover"){
   const sid=await validSectionId(s,p.sectionId);
   if(sid){
     const rows=await s`SELECT * FROM sabrina_photo_photos WHERE section_id=${sid} ORDER BY sort`;
     const list=rows.filter((r:any)=>r.id!==p.id);
     const cover=rows.find((r:any)=>r.id===p.id);
     if(cover){ const ordered=[cover,...list];
       for(let i=0;i<ordered.length;i++) await s`UPDATE sabrina_photo_photos SET sort=${i} WHERE id=${ordered[i].id}`; }
   }
 }
 if(action==="updateProfile"){
   const before=await readProfile(s).catch(()=>null);
   const profile=before?mergeProfile(before,p?.profile??p)
     :normalizeProfile(p?.profile??p);
   await s`INSERT INTO sabrina_photo_settings(key,value)
     VALUES('profile',${JSON.stringify(profile)})
     ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`;
   const replaced=[before?.profileImageUrl||"",before?.aboutImageUrl||""]
     .filter(u=>u&&u!==profile.profileImageUrl&&u!==profile.aboutImageUrl);
   await queueBlobDeletes(s,replaced); }
 return getContentWith(s,seed,true);
}

// Shared photo/section types plus the private "unassigned pool" rules.
// A photo in the pool has sectionId === null (section_id IS NULL in Neon).
// Pool photos (and photos in hidden sections) are admin-only: they must
// never reach the public site, the
// public API, the Selected/favorites strip, or any gallery/modal view.
export type Section={id:string;title:string;subtitle:string;sort:number;
 coverX?:number;coverY?:number;coverZoom?:number;hidden?:boolean};
export type Photo={id:string;sectionId:string|null;url:string;caption:string;
 location:string;date:string;sort:number;favorite?:boolean;hidden?:boolean;
 // Optional, admin-entered only — never invented. altText is the
 // descriptive screen-reader text; camera/exif show in the caption.
 altText?:string;camera?:string;exif?:string;
 // Non-destructive per-photo crop (Dec 29, 2026): focal point as a
 // percentage of the frame plus a zoom. The original file is never
 // altered; cropped displays (chapter cover, showcase, ring, grid
 // thumbnails, admin tiles) frame around the focal point. Defaults
 // 50/50/1 = centered, no extra zoom. Full-photo views (lightbox,
 // admin modal image) ignore it and show the whole frame.
 cropX?:number;cropY?:number;cropZoom?:number};

export type Crop={x:number;y:number;zoom:number};
export const DEFAULT_CROP:Crop={x:50,y:50,zoom:1};
const clampCrop=(v:unknown,lo:number,hi:number,fallback:number)=>{
 const n=Number(v);return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):fallback};
export function photoCrop(p:Partial<Photo>|null|undefined):Crop{
 return {x:clampCrop(p?.cropX,0,100,50),y:clampCrop(p?.cropY,0,100,50),
  zoom:clampCrop(p?.cropZoom,1,2.5,1)}}
export const isDefaultCrop=(c:Crop)=>
 Math.abs(c.x-50)<.01&&Math.abs(c.y-50)<.01&&Math.abs(c.zoom-1)<.001;
// Inline style for a cropped <img>: focal point via object-position,
// zoom via the --crop-zoom variable so each surface's own transform
// (hover lift, showcase crossfade scale, picked-tile shrink) can
// multiply it instead of being overwritten by an inline transform.
// Surfaces opt in with transform:scale(... * var(--crop-zoom,1)).
export function cropImgStyle(p:Partial<Photo>|null|undefined){
 const c=photoCrop(p);
 return {objectPosition:`${c.x}% ${c.y}%`,
  transformOrigin:`${c.x}% ${c.y}%`,
  "--crop-zoom":String(c.zoom)} as Record<string,string>}

// Admin UI sentinel for the pool "section". Never stored in the database;
// toSectionId() converts it (and ""/null/undefined) to a real null.
export const POOL_ID="__pool__";
export const POOL_TITLE="Private pool";

export const isPoolId=(id:unknown)=>id===POOL_ID;
export function toSectionId(id:unknown):string|null{
 if(id===null||id===undefined||id===""||id===POOL_ID)return null;
 return String(id);
}
// The list key a photo belongs to in admin drafts: its section id, or POOL_ID.
export const listKeyOf=(p:Pick<Photo,"sectionId">)=>p.sectionId??POOL_ID;

export function isPublicPhoto(p:Photo,sectionIds:Set<string>):boolean{
 return !p.hidden&&!!p.sectionId&&sectionIds.has(p.sectionId);
}
// Hidden sections are admin-only, like the pool: the section itself and
// every photo in it stay out of public reads (homepage, ring, chapter
// lists, deep links, Selected). Photos are untouched in the database.
export const publicSections=(sections:Section[]):Section[]=>
 sections.filter(s=>!s.hidden);
export function filterPublicPhotos(photos:Photo[],sections:Section[]):Photo[]{
 const ids=new Set(publicSections(sections).map(s=>s.id));
 return photos.filter(p=>isPublicPhoto(p,ids));
}

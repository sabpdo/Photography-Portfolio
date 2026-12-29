// Chapter deep links: #/chapter/<name> · #/chapter/<name>/photo/<id>
//                      #/selected/photo/<id>  (opened from favorites)
// The chapter segment is the chapter's name, URL-encoded (so
// "Black & White" is #/chapter/Black%20%26%20White and "Animals" is
// #/chapter/Animals; the lowercase slug #/chapter/animals resolves
// too). Parsing is forgiving: a chapter id, the exact name in any
// case, a slug of the name ("black-and-white"), and the pre-rename
// names ("B&W", "In Lucca") all resolve to the same chapter, so old
// links keep working; the caller canonicalizes the URL to the
// encoded current name.
export type RouteChapter={id:string;title:string};
export type Route={kind:"home"|"chapter"|"selected";chapterRef?:string;
 photoId?:string;view?:"single"|"grid"};
export const parseRoute=(hash:string):Route=>{
 const dec=(v:string)=>{try{return decodeURIComponent(v)}catch{return v}};
 let m=hash.match(/^#\/chapter\/([^/?]+)(?:\/photo\/([^/?]+))?(?:\?view=(grid|stream))?$/);
 if(m)return{kind:"chapter",chapterRef:dec(m[1]),
   photoId:m[2]?dec(m[2]):undefined,
   view:m[3]?(m[3]==="grid"?"grid":"single"):undefined};
 m=hash.match(/^#\/selected\/photo\/([^/?]+)$/);
 if(m)return{kind:"selected",photoId:dec(m[1])};
 return{kind:"home"}};
export const chapterSlug=(v:string)=>v.trim().toLowerCase()
 .replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-")
 .replace(/^-+|-+$/g,"");
const CHAPTER_ALIASES:Record<string,string>={"b&w":"black & white",
 "in lucca":"lucca"};
export function resolveChapter<T extends RouteChapter>(
 ref:string,all:T[]):T|null{
 const byId=all.find(s=>s.id===ref);if(byId)return byId;
 const name=CHAPTER_ALIASES[ref.trim().toLowerCase()]||ref;
 const lower=name.trim().toLowerCase();
 return all.find(s=>s.title.trim().toLowerCase()===lower)
  ||all.find(s=>chapterSlug(s.title)===chapterSlug(name))||null}
// Canonical segment: the encoded name, unless the name is blank or
// shared by another chapter — then the stable id, which always parses.
export const chapterSegment=(sec:RouteChapter,all:RouteChapter[])=>{
 const title=sec.title.trim();
 const dup=all.some(s=>s.id!==sec.id&&
  s.title.trim().toLowerCase()===title.toLowerCase());
 return encodeURIComponent(title&&!dup?title:sec.id)};
export const chapterHash=(sec:RouteChapter,all:RouteChapter[])=>
 `#/chapter/${chapterSegment(sec,all)}`;

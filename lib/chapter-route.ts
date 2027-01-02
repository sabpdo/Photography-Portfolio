// Chapter deep links: #/chapter/<slug> · #/chapter/<slug>/photo/<id>
//                      #/selected/photo/<id>  (opened from favorites)
// The chapter segment is the title slug ("black-and-white"), the
// same segment as the /chapter/<slug> page. Parsing is forgiving:
// a chapter id, the exact name in any case, an encoded name, and
// the pre-rename names ("B&W", "In Lucca") all resolve to the same
// chapter, so old links keep working; the caller canonicalizes the
// URL to the slug.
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
// Canonical segment: the title slug — the same segment the
// /chapter/<slug> page uses, so hash links and chapter URLs never
// disagree. Blank or slug-colliding titles fall back to the stable
// id, which always parses. Old encoded-name links still resolve
// (resolveChapter above) and are canonicalized to the slug.
export const chapterSegment=(sec:RouteChapter,all:RouteChapter[])=>{
 const slug=chapterSlug(sec.title);
 const dup=all.some(s=>s.id!==sec.id&&chapterSlug(s.title)===slug);
 return encodeURIComponent(slug&&!dup?slug:sec.id)};
export const chapterHash=(sec:RouteChapter,all:RouteChapter[])=>
 `#/chapter/${chapterSegment(sec,all)}`;
export const chapterPath=(sec:RouteChapter,all:RouteChapter[])=>
 `/chapter/${chapterSegment(sec,all)}`;

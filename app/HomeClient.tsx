"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import type Lenis from "lenis";
import "./book.css";
import {displayTitle,displayLocation} from "../lib/metadata";
import {parseRoute,resolveChapter,chapterHash,chapterSlug} from "../lib/chapter-route";
import {SiteHeader,SiteFooter} from "./SiteChrome";
import photoRatios from "../lib/photo-dimensions.json";
import {DEFAULT_PROFILE,normalizeProfile,instagramHandle}
 from "../lib/profile";
import type {Profile} from "../lib/profile";
/* Photo book / gallery wall (Dec 28, 2026 anti-template redesign).
   Cover plate full-screen with no headline, spinning ring as contents,
   chapter spreads at varied sizes on a ground tinted by the current
   photo. Near-black/white, tiny captions, no accent, no small-caps
   labels, numbering, hairlines, identical cards, or fade-ins.
   Kept: SSR initial content + server cache, responsive sizes, the
   spinning ring, deep links, lightbox zoom. Admin untouched. */
type P={id:string;sectionId:string;url:string;caption:string;location:string;date:string;favorite?:boolean;hidden?:boolean;altText?:string;camera?:string;exif?:string;
 cropX?:number;cropY?:number;cropZoom?:number};
type S={id:string;title:string;subtitle:string;coverX?:number;coverY?:number;coverZoom?:number;hidden?:boolean};
// Public photos arrive as /api/photo/<id> proxy URLs (originals are
// never exposed); width rides the query and caps at 1600px. Wix URLs
// only appear in admin preview, which keeps direct sizing.
const sized=(u:string,w:number)=>u.startsWith("/api/photo/")
 ?`${u.split("?")[0]}?w=${Math.min(w,1600)}`
 :u.includes("static.wixstatic.com")
 ?u.replace(/w_\d+,h_\d+/g,`w_${w},h_${w}`).replace(/q_\d+/g,"q_82"):u;
// Responsive variants: phones download a phone-sized photo, not the
// desktop one (hero was 1600px/~420KB on a 390px screen, Dec 28 2026).
const srcSet=(u:string,ws:number[])=>{
 const capped=[...new Set(ws.map(w=>Math.min(w,1600)))];
 return u.startsWith("/api/photo/")||u.includes("static.wixstatic.com")
 ?capped.map(w=>`${sized(u,w)} ${w}w`).join(", "):undefined};
const reduced=()=>typeof window!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
// Descriptive alt from admin when present; otherwise title + location,
// never an invented description of what is in the frame.
const photoAlt=(ph:P)=>{
 const custom=(ph.altText||"").trim();if(custom)return custom;
 const title=displayTitle(ph),loc=displayLocation(ph);
 return [title,loc].filter(Boolean).join(", ")||"Photograph by Sabrina Do"};
const photoMeta=(ph:P)=>[displayLocation(ph),(ph.date||"").trim(),
 (ph.camera||"").trim(),(ph.exif||"").trim()].filter(Boolean).join(" · ");
const warmWidth=()=>typeof window!=="undefined"&&window.innerWidth<=640?960:1400;
// Chapter/photo links are real anchors (correct hash to copy or open
// in a new tab); a plain click is handled in-page for the managed
// history/expand animation, modified clicks keep browser behavior.
const plainClick=(e:React.MouseEvent)=>
 e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey;
/* Per-photo non-destructive crop set in admin: focal point + zoom,
   applied wherever the photo is displayed cropped. Full-photo views
   (lightbox) show the whole frame and ignore it. */
type Crop={x:number;y:number;zoom:number};
const cropOf=(ph:P):Crop=>({x:ph.cropX??50,y:ph.cropY??50,
 zoom:Math.min(2.5,Math.max(1,ph.cropZoom??1))});
const cropStyle=(c:Crop)=>({objectPosition:`${c.x}% ${c.y}%`,
 transformOrigin:`${c.x}% ${c.y}%`,
 "--crop-zoom":String(c.zoom)} as React.CSSProperties);
const Ico=({d}:{d:string})=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);
const ChevLeft=()=><Ico d="m14 6-6 6 6 6"/>;
const ChevRight=()=><Ico d="m10 6 6 6-6 6"/>;
const IgIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>
 <circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>);
const MailIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>);

/* Shimmer placeholder only — no second blur-thumb request per photo.
   The sharp image crossfades in after decode. One retry on errors. */
function Img({src,srcSet:ss,sizes,alt,className,loading,fetchPriority,naturalAspect,aspectRatio,crop,deferred}:
 {src:string;srcSet?:string;sizes?:string;alt:string;className?:string;
  loading?:"lazy"|"eager";fetchPriority?:"high"|"low"|"auto";
  naturalAspect?:boolean;aspectRatio?:number;crop?:Crop;deferred?:boolean}){
 /* Stacked crossfade layers sit in the viewport at opacity 0, so
    native lazy loading fetches every cover up front. Deferred layers
    render only the placeholder until they near the front; once shown
    they stay loaded. */
 const [seen,setSeen]=useState(!deferred);
 useEffect(()=>{if(!deferred)setSeen(true)},[deferred]);
 const [retry,setRetry]=useState(0);
 const [ratio,setRatio]=useState<number|null>(null);
 const [on,setOn]=useState(false); const [near,setNear]=useState(false);
 const wrapRef=useRef<HTMLSpanElement>(null);
 const reveal=useCallback((el:HTMLImageElement)=>{
   if(naturalAspect&&el.naturalWidth>0&&el.naturalHeight>0)
     setRatio(el.naturalWidth/el.naturalHeight);
   if(el.decode)el.decode().then(()=>setOn(true)).catch(()=>setOn(true));
   else setOn(true)},[naturalAspect]);
 const refCb=useCallback((el:HTMLImageElement|null)=>{
   if(el&&el.complete&&el.naturalWidth>0)reveal(el)},[reveal]);
 useEffect(()=>{if(on)return;const el=wrapRef.current;if(!el)return;
   if(typeof IntersectionObserver==="undefined"){setNear(true);return}
   const io=new IntersectionObserver(es=>setNear(es.some(e=>e.isIntersecting)),
     {rootMargin:"240px"});
   io.observe(el);return ()=>io.disconnect()},[on]);
 return <span ref={wrapRef}
   style={naturalAspect?{aspectRatio:String(ratio||aspectRatio||1.5)}:undefined}
   className={`blur-wrap${on?" loaded":""}${near&&!on?" shimmering":""}`}>
   <span className="blur-shimmer" aria-hidden="true"/>
   {seen&&<img ref={refCb} className={`blur-main${className?" "+className:""}`}
     style={crop?cropStyle(crop):undefined}
     data-crop-zoom={crop?crop.zoom:undefined}
     src={retry?`${src}${src.includes("?")?"&":"?"}retry=${retry}`:src}
     srcSet={retry?undefined:ss} sizes={sizes} alt={alt} loading={loading}
     fetchPriority={fetchPriority} draggable={false} decoding="async"
     onError={()=>{if(retry<1)setTimeout(()=>setRetry(1),600)}}
     onLoad={e=>reveal(e.currentTarget)}/>}
 </span>;
}
const warmed=new Set<string>();
const warmImage=(url:string,ss?:string,sizes?:string)=>{
 const key=ss?`${url}|${sizes||""}`:url;
 if(!url||warmed.has(key))return;warmed.add(key);
 const im=new Image();(im as any).fetchPriority="low";im.decoding="async";
 if(ss){im.srcset=ss;if(sizes)im.sizes=sizes}
 im.src=url;if(im.decode)im.decode().catch(()=>{})};

/* Dominant color of a photo, sampled from its 48px variant (Wix CDN
   sends CORS *), cached per URL. The chapter/lightbox ground is this
   color pulled most of the way to near-black: a subtle tint that
   changes as you move through the plates, never an accent. */
type RGB=[number,number,number];
const colorCache=new Map<string,RGB>();
function useDominant(photo:P|null):RGB|null{
 const [rgb,setRgb]=useState<RGB|null>(photo?colorCache.get(photo.url)||null:null);
 useEffect(()=>{if(!photo){setRgb(null);return}
   const hit=colorCache.get(photo.url);
   if(hit){setRgb(hit);return}
   let live=true;const im=new Image();im.crossOrigin="anonymous";
   im.onload=()=>{try{
     const c=document.createElement("canvas");c.width=c.height=24;
     const x=c.getContext("2d");if(!x)return;
     x.drawImage(im,0,0,24,24);
     const d=x.getImageData(0,0,24,24).data;
     let r=0,g=0,b=0,n=0;
     for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];n++}
     r/=n;g/=n;b/=n;
     const gray=(r+g+b)/3; // lean slightly into the hue
     const out:RGB=[gray+(r-gray)*1.3,gray+(g-gray)*1.3,gray+(b-gray)*1.3]
       .map(v=>Math.min(255,Math.max(0,Math.round(v)))) as RGB;
     colorCache.set(photo.url,out);if(live)setRgb(out);
    }catch{/* tainted or undecodable: keep near-black */}};
   im.src=sized(photo.url,48);
   return ()=>{live=false}},[photo]);
 return rgb;
}
const tinted=(rgb:RGB|null,keep:number)=>{
 if(!rgb)return "#0a0a0a";
 const [r,g,b]=rgb.map(v=>Math.round(10+(v-10)*keep));
 return `rgb(${r},${g},${b})`};

/* Lightbox zoom stage: pinch, double-tap/click, wheel, drag-pan when
   zoomed, swipe to step when not. Stepping to a neighbouring photo
   keeps the outgoing photo on stage until the incoming one has
   decoded, then the two crossfade with a short directional drift —
   no blank flash, no shimmer replacing a photo that was already
   showing. Zoom resets on every photo change. */
type StagePhoto={src:string;srcSet?:string;sizes?:string;thumb?:string;alt:string;crop?:Crop};
function ZoomStage({src,srcSet:imgSrcSet,sizes,thumb,alt,direction=0,onSwipe,onZoom,controlsRef,crop}:{src:string;srcSet?:string;sizes?:string;thumb?:string;alt:string;direction?:number;onSwipe:(d:number)=>void;onZoom?:(s:number)=>void;controlsRef?:React.MutableRefObject<{step:(f:number)=>void;reset:()=>void}|null>;crop?:Crop}){
 const [loadedSrc,setLoadedSrc]=useState<string|null>(null);
 const imgOn=loadedSrc===src;
 const [enteredSrc,setEnteredSrc]=useState<string|null>(null);
 const entered=enteredSrc===src;
 /* Two persistent layers at most: the outgoing layer's <img> element
    itself stays mounted (never re-requested) until the incoming
    photo has decoded and crossfaded in. */
 const [layers,setLayers]=useState<StagePhoto[]>([
   {src,srcSet:imgSrcSet,sizes,thumb,alt,crop}]);
 const [retry,setRetry]=useState(0);
 /* Derived during render so the very first frame after a click
    already has both layers and no stale "entered" state. */
 const effectiveLayers=layers[layers.length-1]?.src===src?layers
   :[...layers.filter(l=>l.src!==src).slice(-1),
     {src,srcSet:imgSrcSet,sizes,thumb,alt,crop}];
 useEffect(()=>{
   setLayers(prev=>prev[prev.length-1]?.src===src?prev
     :[...prev.filter(l=>l.src!==src).slice(-1),
       {src,srcSet:imgSrcSet,sizes,thumb,alt,crop}]);
   setRetry(0);setAnim(false);setT({s:1,x:0,y:0});
   // eslint-disable-next-line react-hooks/exhaustive-deps
 },[src]);
 const outgoing=effectiveLayers.length>1?effectiveLayers[0]:null;
 useEffect(()=>{if(!imgOn)return;
   const raf=requestAnimationFrame(()=>requestAnimationFrame(
     ()=>setEnteredSrc(src)));
   return ()=>cancelAnimationFrame(raf)},[imgOn,src]);
 useEffect(()=>{if(!entered||!outgoing)return;
   const id=setTimeout(()=>setLayers(prev=>prev.filter(l=>l.src===src)),
     reduced()?0:620);
   return ()=>clearTimeout(id)},[entered,outgoing,src]);
 const [t,setT]=useState({s:1,x:0,y:0}); const [anim,setAnim]=useState(false);
 const stageRef=useRef<HTMLDivElement>(null); const imgRef=useRef<HTMLImageElement>(null);
 const tRef=useRef(t); tRef.current=t;
 const pointers=useRef(new Map<number,{x:number;y:number}>());
 const gesture=useRef<{dist:number;s:number;cx:number;cy:number;x:number;y:number}|null>(null);
 const drag=useRef<{x:number;y:number;tx:number;ty:number;t0:number;moved:number}|null>(null);
 const lastTap=useRef<{t:number;x:number;y:number}|null>(null);
 const clampT=useCallback((n:{s:number;x:number;y:number})=>{
   const s2=Math.min(4,Math.max(.5,n.s));
   if(s2<=1.01)return{s:s2,x:0,y:0};
   const st=stageRef.current,im=imgRef.current;
   const maxX=st&&im?Math.max(0,(im.offsetWidth*s2-st.clientWidth)/2)+48:400;
   const maxY=st&&im?Math.max(0,(im.offsetHeight*s2-st.clientHeight)/2)+48:400;
   return{s:s2,x:Math.min(maxX,Math.max(-maxX,n.x)),y:Math.min(maxY,Math.max(-maxY,n.y))}},[]);
 const zoomAt=useCallback((clientX:number,clientY:number,target:number,animate=true)=>{
   const st=stageRef.current;if(!st)return;const r=st.getBoundingClientRect();
   const mx=clientX-(r.left+r.width/2),my=clientY-(r.top+r.height/2);
   const cur=tRef.current;const ns=Math.min(4,Math.max(.5,target));
   setAnim(animate&&!reduced());
   setT(clampT({s:ns,x:mx-(mx-cur.x)*(ns/cur.s),y:my-(my-cur.y)*(ns/cur.s)}))},[clampT]);
 useEffect(()=>{onZoom?.(t.s)},[t.s,onZoom]);
 const zoomStep=useCallback((f:number)=>{
   const st=stageRef.current;if(!st)return;const r=st.getBoundingClientRect();
   zoomAt(r.left+r.width/2,r.top+r.height/2,tRef.current.s*f)},[zoomAt]);
 useEffect(()=>{if(controlsRef)controlsRef.current={step:zoomStep,
   reset:()=>{setAnim(!reduced());setT({s:1,x:0,y:0})}}},[controlsRef,zoomStep]);
 useEffect(()=>{const el=stageRef.current;if(!el)return;
   const wheel=(e:WheelEvent)=>{e.preventDefault();
     zoomAt(e.clientX,e.clientY,tRef.current.s*Math.exp(-e.deltaY*.0016),false)};
   el.addEventListener("wheel",wheel,{passive:false});
   return ()=>el.removeEventListener("wheel",wheel)},[zoomAt]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{
   if(e.key==="+"||e.key==="=")zoomStep(1.4);
   if(e.key==="-"||e.key==="_")zoomStep(1/1.4);
   if(e.key==="0"){setAnim(!reduced());setT({s:1,x:0,y:0})}};
  addEventListener("keydown",key);return ()=>removeEventListener("keydown",key)},[zoomStep]);
 const revealMain=useCallback((el:HTMLImageElement)=>{
   const forSrc=src;
   if(el.decode)el.decode().then(()=>setLoadedSrc(forSrc)).catch(()=>setLoadedSrc(forSrc));
   else setLoadedSrc(forSrc)},[src]);
 const mainRefCb=useCallback((el:HTMLImageElement|null)=>{
   imgRef.current=el;
   if(el&&el.complete&&el.naturalWidth>0)revealMain(el)},[revealMain]);
 const onDown=(e:React.PointerEvent)=>{
   (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
   pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});setAnim(false);
   if(pointers.current.size===2){
     const[a,b]=[...pointers.current.values()];
     gesture.current={dist:Math.hypot(a.x-b.x,a.y-b.y)||1,s:tRef.current.s,
       cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,x:tRef.current.x,y:tRef.current.y};
     drag.current=null}
   else drag.current={x:e.clientX,y:e.clientY,tx:tRef.current.x,ty:tRef.current.y,
     t0:Date.now(),moved:0}};
 const onMove=(e:React.PointerEvent)=>{
   if(!pointers.current.has(e.pointerId))return;
   pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.current.size===2&&gesture.current){
     const[a,b]=[...pointers.current.values()];const g=gesture.current;
     const dist=Math.hypot(a.x-b.x,a.y-b.y)||1;
     const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
     setT(clampT({s:g.s*(dist/g.dist),x:g.x+(cx-g.cx),y:g.y+(cy-g.cy)}));return}
   const d=drag.current;if(!d)return;
   const dx=e.clientX-d.x,dy=e.clientY-d.y;d.moved=Math.max(d.moved,Math.hypot(dx,dy));
   if(tRef.current.s>1)setT(clampT({s:tRef.current.s,x:d.tx+dx,y:d.ty+dy}))};
 const onUp=(e:React.PointerEvent)=>{
   const wasPinch=pointers.current.size>=2;
   pointers.current.delete(e.pointerId);
   if(pointers.current.size<2)gesture.current=null;
   const d=drag.current;drag.current=null;
   if(wasPinch||!d)return;
   const dx=e.clientX-d.x,dy=e.clientY-d.y;
   if(tRef.current.s<=1&&Math.abs(dx)>56&&Math.abs(dx)>Math.abs(dy)*1.4){
     onSwipe(dx<0?1:-1);return}
   if(d.moved<9&&Date.now()-d.t0<350){
     const now=Date.now(),lt=lastTap.current;
     if(lt&&now-lt.t<340&&Math.hypot(e.clientX-lt.x,e.clientY-lt.y)<44){
       lastTap.current=null;
       if(tRef.current.s>1){setAnim(!reduced());setT({s:1,x:0,y:0})}
       else zoomAt(e.clientX,e.clientY,2.5)}
     else lastTap.current={t:now,x:e.clientX,y:e.clientY}}};
 const dirClass=direction>0?" dir-next":direction<0?" dir-prev":" dir-none";
 return <div ref={stageRef}
   className={`bk-lb-stage${t.s>1?" zoomed":""}${imgOn?"":" lb-loading"}${entered?" entered":""}`}
   onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
   onPointerCancel={onUp} onClick={e=>e.stopPropagation()}>
  <span className="lb-shimmer" aria-hidden="true"/>
  {effectiveLayers.map(layer=>{const isCurrent=layer.src===src;
   return <span key={layer.src} aria-hidden={!isCurrent}
    className={isCurrent
      ?`bk-lb-enter${dirClass}${entered?" in":""}`
      :`bk-lb-outgoing${direction>0?" dir-next":direction<0?" dir-prev":" dir-none"}${entered?" leaving":""}`}>
   <img ref={isCurrent?mainRefCb:undefined}
    alt={isCurrent?alt:""} draggable={false}
    src={isCurrent&&retry?`${layer.src}${layer.src.includes("?")?"&":"?"}retry=${retry}`:layer.src}
    srcSet={isCurrent&&retry?undefined:layer.srcSet} sizes={layer.sizes}
    onError={isCurrent?()=>{if(retry<1)setTimeout(()=>setRetry(1),600)}:undefined}
    className={isCurrent?(imgOn?"bk-lb-main on":"bk-lb-main"):"bk-lb-main on"}
    onLoad={isCurrent?e=>revealMain(e.currentTarget):undefined}
    style={isCurrent?{transform:`translate(${t.x}px,${t.y}px) scale(${t.s*(crop?.zoom??1)})`,
      objectPosition:crop?`${crop.x}% ${crop.y}%`:undefined,
      transformOrigin:crop?`${crop.x}% ${crop.y}%`:undefined,
      transition:anim?"transform .38s cubic-bezier(.22,1,.36,1)":"none"}
     :layer.crop?{transform:`scale(${layer.crop.zoom})`,
      objectPosition:`${layer.crop.x}% ${layer.crop.y}%`,
      transformOrigin:`${layer.crop.x}% ${layer.crop.y}%`}:undefined}/>
  </span>})}
 </div>;
}

/* Spinning chapter ring: chapter covers ride a large circle — drag
   to spin, release and it eases continuously (no bounce, no
   overshoot) into a snap with one chapter at top. Very slow idle
   drift. Items and the center preview fade by angular distance
   from the top, so the center crossfades as the wheel turns and
   only the nearest label(s) show. Transform/opacity-only rAF;
   reduced motion = no auto-spin, instant snap. */
function ChapterRing({items,onOpen}:{items:{sec:S;photo:P}[];
 onOpen:(id:string)=>void}){
 const n=items.length,step=n?360/n:360;
 const wrapRef=useRef<HTMLDivElement>(null);
 const angle=useRef(0),vel=useRef(0),target=useRef<number|null>(null);
 const drag=useRef<{a0:number;ang0:number;last:number;t:number;moved:number;captured:boolean;pointerId:number}|null>(null);
 const draggedAt=useRef(0);
 const hover=useRef(false);
 const idleSince=useRef(0);
 const itemRefs=useRef<(HTMLButtonElement|null)[]>([]);
 const centerRefs=useRef<(HTMLSpanElement|null)[]>([]);
 const titleRefs=useRef<(HTMLSpanElement|null)[]>([]);
 const [active,setActive]=useState(0);
 const [interacted,setInteracted]=useState(false);
 const activeRef=useRef(0);
 const visibleRef=useRef(true);
 const writtenAngle=useRef<number|null>(null);
 useEffect(()=>{const el=wrapRef.current;if(!el||typeof IntersectionObserver==="undefined")return;
  const io=new IntersectionObserver(es=>{visibleRef.current=es.some(e=>e.isIntersecting)},
   {rootMargin:"240px"});
  io.observe(el);return ()=>io.disconnect()},[]);
 const idxOf=(a:number)=>n?((Math.round(-a/step)%n)+n)%n:0;
 useEffect(()=>{if(!n)return;let raf=0,last=performance.now();
  idleSince.current=performance.now();
  const frame=(now:number)=>{raf=requestAnimationFrame(frame);
   /* Offscreen (e.g. while the showcase is scrolling) the ring does
      no work at all, so it never steals frames from the scroll. */
   if(!visibleRef.current){last=now;return}
   const dt=Math.min(50,now-last)/1000;last=now;
   if(drag.current){/* angle set by pointer; holding still bleeds
      velocity so a slow release snaps instead of flicking */
     if(now-drag.current.t>70)vel.current*=Math.exp(-dt*9)}
   else if(target.current!==null){
     /* Continuous exponential ease: fast enough to feel responsive,
        slow enough to read, and it can never overshoot or bounce. */
     const d=target.current-angle.current;
     if(Math.abs(d)<.12){angle.current=target.current;target.current=null;
       idleSince.current=now}
     else angle.current+=d*(reduced()?1:1-Math.exp(-dt*3.1))}
   else if(Math.abs(vel.current)>1.5){
     angle.current+=vel.current*dt;
     vel.current*=Math.exp(-dt*1.9);
     if(Math.abs(vel.current)<=10){vel.current=0;
       target.current=Math.round(angle.current/step)*step}}
   else if(!reduced()&&!hover.current&&now-idleSince.current>4500)
     angle.current+=1.5*dt;
   if(writtenAngle.current!==null&&
      Math.abs(angle.current-writtenAngle.current)<.002)return;
   writtenAngle.current=angle.current;
   const el=wrapRef.current;
   if(el)el.style.setProperty("--ring-angle",`${angle.current}deg`);
   /* Distance fade: 1 at the top, 0 one step away. Adjacent fades
      sum to 1, so the center is a true continuous crossfade. */
   for(let k=0;k<n;k++){
     const pos=((angle.current+k*step)%360+540)%360-180;
     const fade=Math.max(0,1-Math.abs(pos)/step);
     const f=fade.toFixed(3);
     itemRefs.current[k]?.style.setProperty("--fade",f);
     const layer=centerRefs.current[k];
     if(layer)layer.style.opacity=f;
     const title=titleRefs.current[k];
     if(title)title.style.opacity=f;
   }
   const i=idxOf(angle.current);
   if(i!==activeRef.current){activeRef.current=i;setActive(i)}};
  raf=requestAnimationFrame(frame);
  return ()=>cancelAnimationFrame(raf)},[n,step]);
 if(!n)return null;
 const centerAngle=(e:React.PointerEvent)=>{const r=wrapRef.current!
   .getBoundingClientRect();
   return Math.atan2(e.clientY-(r.top+r.height/2),
     e.clientX-(r.left+r.width/2))*180/Math.PI};
 const spinTo=(i:number)=>{vel.current=0;
   idleSince.current=performance.now();
   let t=-i*step;const cur=angle.current;
   t=cur+(((t-cur)%360)+540)%360-180;target.current=t};
 const onDown=(e:React.PointerEvent)=>{
   setInteracted(true);
   if((e.target as HTMLElement).closest(".bk-ring-center"))return;
   drag.current={a0:centerAngle(e),ang0:angle.current,
     last:centerAngle(e),t:performance.now(),moved:0,captured:false,
     pointerId:e.pointerId};
   vel.current=0;target.current=null};
 const onMove=(e:React.PointerEvent)=>{const d=drag.current;if(!d)return;
   const a=centerAngle(e);let da=a-d.a0;
   if(da>180)da-=360;if(da<-180)da+=360;
   d.moved=Math.max(d.moved,Math.abs(da));
   if(d.moved>4&&!d.captured){d.captured=true;
     (e.currentTarget as HTMLElement).setPointerCapture?.(d.pointerId)}
   let stepDa=a-d.last;if(stepDa>180)stepDa-=360;if(stepDa<-180)stepDa+=360;
   const now=performance.now(),dt=Math.max(1,now-d.t);
   const inst=Math.max(-220,Math.min(220,stepDa/dt*1000));
   vel.current=vel.current*.65+inst*.35;d.last=a;d.t=now;
   angle.current=d.ang0+da};
 const onUp=()=>{const d=drag.current;drag.current=null;if(!d)return;
   idleSince.current=performance.now();
   if(d.moved>4)draggedAt.current=Date.now();
   if(d.moved<3){vel.current=0;return}
   /* Always settle snapped: a slow release eases to the nearest
      chapter, a flick carries with inertia first, then snaps. */
   if(Math.abs(vel.current)<=26){
     const projected=angle.current+vel.current*.18;
     vel.current=0;
     target.current=Math.round(projected/step)*step}};
 const cur=items[active];
 return <><div ref={wrapRef} className="bk-ring" role="group"
   aria-label="Chapters" tabIndex={0}
   onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
   onPointerCancel={onUp}
   onPointerEnter={e=>{if(e.pointerType==="mouse")hover.current=true}}
   onPointerLeave={()=>{hover.current=false}}
   onFocus={()=>{hover.current=true}} onBlur={()=>{hover.current=false}}
   onKeyDown={e=>{
     if(e.key==="ArrowRight"||e.key==="ArrowDown"){e.preventDefault();
       spinTo((activeRef.current+1)%n)}
     if(e.key==="ArrowLeft"||e.key==="ArrowUp"){e.preventDefault();
       spinTo((activeRef.current-1+n)%n)}
     if(e.key==="Enter"){e.preventDefault();onOpen(items[activeRef.current].sec.id)}}}>
  <div className="bk-ring-rotor">
   {items.map(({sec,photo},i)=>(
    <button key={sec.id} type="button"
      ref={el=>{itemRefs.current[i]=el}}
      className={`bk-ring-item${i===active?" on":""}`}
      style={{"--a":`${i*step}deg`} as React.CSSProperties}
      aria-label={i===active?`Open ${sec.title}`:`Spin to ${sec.title}`}
      onClick={()=>{if(Date.now()-draggedAt.current<250)return;
        if(i===activeRef.current)onOpen(sec.id);else spinTo(i)}}>
      <span className="bk-ring-item-inner">
        <Img src={sized(photo.url,400)} srcSet={srcSet(photo.url,[256,400,560])} sizes="(max-width:640px) 34vw, 220px" alt="" loading="lazy" fetchPriority="low" crop={cropOf(photo)}/>
        <span className="bk-ring-item-label">{sec.title}</span>
      </span>
    </button>))}
  </div>
  <a className="bk-ring-center"
    href={chapterHash(cur.sec,items.map(i=>i.sec))}
    aria-label={`Open ${cur.sec.title} chapter`}
    onClick={e=>{if(plainClick(e)){e.preventDefault();onOpen(cur.sec.id)}}}>
    {items.map(({sec,photo},i)=>(
     <span key={sec.id} aria-hidden="true" className="bk-ring-center-layer"
       ref={el=>{centerRefs.current[i]=el}}
       style={{opacity:i===0?1:0}}>
      <Img src={sized(photo.url,640)} srcSet={srcSet(photo.url,[400,560,800])}
        sizes="(max-width:640px) 56vw, 420px" alt="" crop={cropOf(photo)}
        loading="lazy" fetchPriority="low"
        deferred={Math.min(Math.abs(i-active),n-Math.abs(i-active))>1}/>
     </span>))}
    <span className="bk-ring-veil" aria-hidden="true"/>
    {items.map(({sec},i)=>(
     <span key={sec.id} aria-hidden="true" className="bk-ring-title"
       ref={el=>{titleRefs.current[i]=el}}
       style={{opacity:i===0?1:0}}>{sec.title}</span>))}
  </a>
 </div>
 <p className={`bk-ring-hint${interacted?" faded":""}`} aria-hidden={interacted}>
   Drag to spin · tap the center to open</p>
 <nav className="bk-chapter-list" aria-label="All chapters">
  {items.map(({sec},i)=>(
   <button key={sec.id} type="button"
     className={i===active?"on":""} aria-current={i===active?"true":undefined}
     onClick={()=>{setInteracted(true);
       if(i===activeRef.current)onOpen(sec.id);else spinTo(i)}}>
    {sec.title}</button>))}
 </nav>
 </>;
}



/* OG main-page showcase (restored Dec 28, 2026): chapter titles beside an
   inset photo panel. Scrolling moves through the titles
   and the panel crossfades to that chapter's cover;
   hovering a title previews it, clicking opens the chapter. The
   spinning ring stays below as contents. */
function Showcase({items,onOpen,onAbout,onHome,onChapters,name}:
 {items:{sec:S;photo:P}[];onOpen:(id:string)=>void;
  onAbout:()=>void;onHome:()=>void;onChapters:()=>void;name?:string}){
 const n=items.length;
 const outerRef=useRef<HTMLElement>(null);
 const bgRefs=useRef<(HTMLAnchorElement|null)[]>([]);
 const imgRefs=useRef<(HTMLImageElement|null)[]>([]);
 const titleRefs=useRef<(HTMLAnchorElement|null)[]>([]);
 const progressRef=useRef<HTMLSpanElement>(null);
 const posRef=useRef(0);
 const activeRef=useRef(0);
 const hoverRef=useRef<number|null>(null);
 const settleTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [active,setActive]=useState(0);
 const [hover,setHover]=useState<number|null>(null);
 const [settling,setSettling]=useState(false);
 const shown=hover??active;
 /* Paint one frame of the crossfade directly to the DOM (no React
    re-render per scroll frame): covers, title strength and the
    progress line all follow the scroll position continuously, so
    there is no discrete swap for a timed fade to catch up with. */
 const paint=useCallback((pos:number)=>{
  const still=reduced();
  for(let i=0;i<n;i++){
   const op=still?(i===Math.round(pos)?1:0)
     :Math.max(0,Math.min(1,1-Math.abs(pos-i)));
   const bg=bgRefs.current[i];
   if(bg){bg.style.opacity=String(op);
     bg.style.visibility=op<=.001?"hidden":"visible";
     if(!imgRefs.current[i])
       imgRefs.current[i]=bg.querySelector(".blur-main");
     const img=imgRefs.current[i];
     if(img)img.style.transform=
       `scale(${((1.05-.05*op)*Number(img.dataset.cropZoom||1)).toFixed(4)})`}
   const t=titleRefs.current[i];
   if(t)t.style.opacity=String(.58+.42*op)}
  if(progressRef.current)
   progressRef.current.style.transform=`scaleX(${(pos+1)/n})`},[n]);
 useEffect(()=>{if(!n)return;let raf=0;
  const on=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
    const el=outerRef.current;if(!el)return;
    const total=el.offsetHeight-innerHeight;
    const prog=total>0?Math.min(1,Math.max(0,-el.getBoundingClientRect().top/total)):0;
    posRef.current=prog*(n-1);
    if(hoverRef.current===null)paint(posRef.current);
    const i=Math.min(n-1,Math.round(posRef.current));
    if(i!==activeRef.current){activeRef.current=i;setActive(i)}})};
  on();addEventListener("scroll",on,{passive:true});
  addEventListener("resize",on);
  return ()=>{removeEventListener("scroll",on);
    removeEventListener("resize",on);cancelAnimationFrame(raf)}},[n,paint]);
 const setHoverBoth=(i:number|null)=>{
  hoverRef.current=i;setHover(i);
  if(settleTimer.current)clearTimeout(settleTimer.current);
  if(i!==null){setSettling(false);paint(i)}
  else{/* Ease back to the scroll position instead of snapping. */
   setSettling(true);paint(posRef.current);
   settleTimer.current=setTimeout(()=>setSettling(false),650)}};
 if(!n)return null;
 return <section ref={outerRef}
   className={`bk-showcase${hover!==null||settling?" is-hovering":""}`}
   style={{height:`calc(100svh + ${(n-1)*58}vh)`}}
   aria-label="Chapters">
  <div className="bk-showcase-sticky">
   {items.map(({sec,photo},i)=>(
    <a key={sec.id} aria-hidden={i!==shown}
      href={chapterHash(sec,items.map(x=>x.sec))}
      tabIndex={i===shown?0:-1}
      aria-label={`Open ${sec.title} chapter`}
      onClick={e=>{if(plainClick(e)){e.preventDefault();onOpen(sec.id)}}}
      ref={el=>{bgRefs.current[i]=el}}
      className={`bk-showcase-bg${i===shown?" on":""}`}>
      <Img src={sized(photo.url,1000)}
        srcSet={srcSet(photo.url,[560,800,1100,1400,1800])}
        sizes="(max-width:640px) calc(100vw - 32px), 55vw"
        alt="" crop={cropOf(photo)} loading={i===0?"eager":"lazy"}
        fetchPriority={i===0?"high":"low"} deferred={Math.abs(i-shown)>1}/>
    </a>))}
   <div className="bk-showcase-veil" aria-hidden="true"/>
   <div className="bk-showcase-top">
     <SiteHeader dark name={name} onHome={onHome} onAbout={onAbout} onChapters={onChapters}/>
   </div>
   <ul className="bk-showcase-titles">
    {items.map(({sec},i)=>(
     <li key={sec.id}>
      <a className={i===shown?"on":""}
        href={chapterHash(sec,items.map(x=>x.sec))}
        ref={el=>{titleRefs.current[i]=el}}
        aria-current={i===shown?"true":undefined}
        onMouseEnter={()=>setHoverBoth(i)} onMouseLeave={()=>setHoverBoth(null)}
        onFocus={()=>setHoverBoth(i)} onBlur={()=>setHoverBoth(null)}
        onClick={e=>{if(plainClick(e)){e.preventDefault();onOpen(sec.id)}}}>
        <span className="bk-showcase-name">{sec.title}</span>
      </a>
     </li>))}
   </ul>
   <div className="bk-showcase-foot">
     <span className="bk-showcase-progress" aria-hidden="true">
       <span ref={progressRef}
         style={{transform:`scaleX(${(shown+1)/n})`}}/></span>
   </div>
  </div>
 </section>;
}

/* Grid view: many uncropped photos at once, natural shapes in
   columns. Click one to see it single. */
function GridView({photos:ps,onPick,photoHref}:
 {photos:P[];onPick:(i:number)=>void;photoHref:(ph:P)=>string}){
 if(!ps.length)return <p className="bk-empty">No photos in this chapter yet.</p>;
 return <div className="bk-grid">
  {ps.map((ph,i)=>{const title=displayTitle(ph),loc=displayLocation(ph);
   // Warm on intent only (hover dwell / keyboard focus), capped on
   // phones — a scroll-touch must not download the stage size.
   let warmTimer:ReturnType<typeof setTimeout>|null=null;
   const warm=()=>{const w=warmWidth();
     warmImage(sized(ph.url,w),srcSet(ph.url,[640,960,1280,1600]),"100vw")};
   const warmSoon=()=>{warmTimer=setTimeout(warm,260)};
   const warmCancel=()=>{if(warmTimer)clearTimeout(warmTimer)};
   return <a key={ph.id} data-photo-id={ph.id} className="bk-grid-item"
     href={photoHref(ph)}
     aria-label={title?`View ${title}`:"View photograph"}
     onMouseEnter={warmSoon} onMouseLeave={warmCancel} onFocus={warm}
     onClick={e=>{if(plainClick(e)){e.preventDefault();onPick(i)}}}>
     <Img src={sized(ph.url,640)}
       srcSet={srcSet(ph.url,[400,640,960,1280])}
       sizes="(max-width:640px) 50vw,(max-width:1024px) 33vw,25vw"
       alt={photoAlt(ph)} crop={cropOf(ph)} loading={i<6?"eager":"lazy"} naturalAspect
       aspectRatio={(photoRatios as Record<string,number>)[ph.id]}
       fetchPriority={i===0?"high":"low"}/>
     {(title||loc)&&<span className="bk-grid-cap">{title}
       {loc&&<span className="bk-where">{title?" — ":""}{loc}</span>}</span>}
   </a>})}
 </div>;
}

/* Caption row under a single photo: title/location on the shared left
   edge, counter and zoom controls beside the caption. Missing or
   generic titles/locations render nothing. */
function CaptionBar({photo,idx,total,zoomPct,controlsRef,direction=0}:
 {photo:P;idx:number;total:number;zoomPct:number;direction?:number;
  controlsRef:React.MutableRefObject<{step:(f:number)=>void;reset:()=>void}|null>}){
 const title=displayTitle(photo);
 const bits=photoMeta(photo);
 const [shared,setShared]=useState(false);
 const share=async()=>{
  const url=location.href;
  try{
   if(navigator.share){await navigator.share({title:title||"Sabrina Do Photography",url});return}
   await navigator.clipboard.writeText(url);
   setShared(true);setTimeout(()=>setShared(false),2200);
  }catch{/* share sheet dismissed */}};
 return <div className="bk-caption-bar">
  <div key={photo.id} aria-live="polite"
    className={`bk-caption-text bk-caption-in${direction>0?" dir-next":direction<0?" dir-prev":""}`}>
   {title&&<p className="bk-lb-caption">{title}</p>}
   {bits&&<p className="bk-lb-exif">{bits}</p>}
  </div>
  <span className="bk-caption-actions">
   <button type="button" onClick={share}>{shared?"Link copied":"Share"}</button>
   <a href={`/prints?photo=${encodeURIComponent(title||photo.id)}`}>Order a print</a>
  </span>
  <span key={`c-${photo.id}`} className="bk-counter bk-caption-in"
    role="status" aria-live="polite"
    aria-label={`Photo ${idx+1} of ${total}`}>
    {idx+1} / {total}</span>
  <span className="bk-zoom" role="group" aria-label="Zoom controls">
   <button aria-label="Zoom out" disabled={zoomPct<=50}
     onClick={()=>controlsRef.current?.step(1/1.5)}><Ico d="M5 12h14"/></button>
   <button aria-label="Reset zoom"
     onClick={()=>controlsRef.current?.reset()}>{zoomPct}%</button>
   <button aria-label="Zoom in" disabled={zoomPct>=400}
     onClick={()=>controlsRef.current?.step(1.5)}><Ico d="M12 5v14M5 12h14"/></button>
  </span>
 </div>;
}

/* Focus trap for the modal layers (chapter, chapters list, lightbox):
   Tab cycles inside the topmost dialog, focus returns to whatever
   opened it. */
function useFocusTrap(active:boolean,ref:React.RefObject<HTMLElement|null>){
 useEffect(()=>{
  if(!active)return;
  const prev=document.activeElement as HTMLElement|null;
  const el=ref.current;
  const focusables=()=>el?[...el.querySelectorAll<HTMLElement>(
   'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')]
   .filter(x=>x.getClientRects().length>0||x===document.activeElement):[];
  const first=focusables()[0];
  if(first&&!el?.contains(document.activeElement))first.focus();
  const onKey=(e:KeyboardEvent)=>{
   if(e.key!=="Tab")return;
   const items=focusables();if(!items.length)return;
   const firstEl=items[0],lastEl=items[items.length-1];
   if(e.shiftKey&&document.activeElement===firstEl){
    e.preventDefault();lastEl.focus()}
   else if(!e.shiftKey&&document.activeElement===lastEl){
    e.preventDefault();firstEl.focus()}
   else if(el&&!el.contains(document.activeElement)){
    e.preventDefault();firstEl.focus()}};
  addEventListener("keydown",onKey,true);
  return ()=>{removeEventListener("keydown",onKey,true);
   if(prev&&document.contains(prev))prev.focus()};
 },[active,ref]);
}

export type InitialContent={sections:S[];photos:P[];profile?:Profile}|null;
// Admin preview (app/admin/preview): the target section is included as
// if shown — its hidden flag is stripped server-side — and the page
// opens straight into that chapter. Public reads never set this.
export type PreviewInfo={sectionId:string;title:string;hidden:boolean};
const publicOnly=(d:InitialContent)=>{
 if(!d)return{secs:[] as S[],photos:[] as P[]};
 // Hidden sections never render publicly, even if a payload leaked one:
 // excluding them here also keeps their deep links from resolving.
 const visible=d.sections.filter(x=>!x.hidden);
 const ids=new Set(visible.map(x=>x.id));
 const pub=d.photos.filter(x=>!x.hidden&&!!x.sectionId&&ids.has(x.sectionId));
 return{secs:visible.filter(x=>pub.some(y=>y.sectionId===x.id)),photos:pub}};
export default function Home({initial=null,preview=null,initialChapterId=null}:
 {initial?:InitialContent;preview?:PreviewInfo|null;initialChapterId?:string|null}){
 const [seeded]=useState(()=>publicOnly(initial));
 const [profile,setProfile]=useState<Profile>(
  ()=>normalizeProfile(initial?.profile??DEFAULT_PROFILE));
 const [secs,setSecs]=useState<S[]>(seeded.secs);
 const [photos,setPhotos]=useState<P[]>(seeded.photos);
 const [loaded,setLoaded]=useState(seeded.secs.length>0);
 const [loadError,setLoadError]=useState(false);
 const [openId,setOpenId]=useState<string|null>(initialChapterId);
 const [chaptersOpen,setChaptersOpen]=useState(false);
 const [light,setLight]=useState<{list:P[];idx:number;origin:"chapter"|"selected";chapterId?:string}|null>(null);
 const [currentIdx,setCurrentIdx]=useState(0);
 const [singleDir,setSingleDir]=useState(0);
 const [lightDir,setLightDir]=useState(0);
 const [chapterView,setChapterView]=useState<"single"|"grid">("single");
 const [chapterClearing,setChapterClearing]=useState(false);
 const chapterSwitchTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [zoomPct,setZoomPct]=useState(100);
 const zoomControls=useRef<{step:(f:number)=>void;reset:()=>void}|null>(null);
 const [expand,setExpand]=useState<{id:string;photo:P;title:string}|null>(null);
 const chapterRef=useRef<HTMLDivElement>(null);
 const chaptersRef=useRef<HTMLDivElement>(null);
 const lightRefEl=useRef<HTMLDivElement>(null);
 useFocusTrap(!!light,lightRefEl);
 useFocusTrap(!light&&chaptersOpen,chaptersRef);
 useFocusTrap(!light&&!chaptersOpen&&!!openId,chapterRef);
 const lenisRef=useRef<Lenis|null>(null);
 const scrollSection=useCallback((id:string)=>{
   const el=document.getElementById(id);if(!el)return;
   if(lenisRef.current&&!reduced())
     lenisRef.current.scrollTo(el,{duration:1.15});
   else el.scrollIntoView({behavior:reduced()?"auto":"smooth"})},[]);
 const sdRef=useRef(0); const routeReady=useRef(false);
 // Last hash the UI already reflects (set by applyRoute and by every
 // push/replace below): back/forward fires popstate AND hashchange for
 // one navigation, and the second event must not re-apply the route.
 const lastRouteRef=useRef<string|null>(null);
 const secsRef=useRef<S[]>([]); const photosRef=useRef<P[]>([]);
 const lightRef=useRef<typeof light>(null); const openRef=useRef<string|null>(null);
 useEffect(()=>{secsRef.current=secs},[secs]);
 useEffect(()=>{photosRef.current=photos},[photos]);
 useEffect(()=>{lightRef.current=light},[light]);
 useEffect(()=>{openRef.current=openId},[openId]);
 const load=useCallback(()=>{setLoadError(false);
   fetch("/api/content").then(r=>{if(!r.ok)throw new Error(String(r.status));return r.json()})
   .then(d=>{const all:S[]=(d.sections||[]).filter((s:S)=>!s.hidden);
     const ids=new Set(all.map(s=>s.id));
     // Defense in depth: the public API already excludes the private
     // unassigned pool, hidden photos and hidden sections; never
     // render them here either.
     const pub=(d.photos||[]).filter((p:P)=>!p.hidden&&!!p.sectionId&&ids.has(p.sectionId));
     // A chapter with no public photos stays off the public site and
     // appears on its own once photos are moved into it.
     setSecs(all.filter(s=>pub.some((p:P)=>p.sectionId===s.id)));
     setPhotos(pub);setProfile(normalizeProfile(d.profile));
     setLoaded(true)})
   .catch(()=>setLoadError(true))},[]);
 // SSR initial content: no /api/content waterfall on first paint.
 useEffect(()=>{if(!seeded.secs.length)load()},[load,seeded.secs.length]);
 const bySec=useCallback((id:string)=>photos.filter(p=>p.sectionId===id),[photos]);
 const pushRoute=useCallback((hash:string)=>{
   lastRouteRef.current=hash.startsWith("#")?hash:"";
   if(location.hash===hash)return;
   sdRef.current+=1;history.pushState({sd:sdRef.current},"",hash)},[]);
 const replaceRoute=useCallback((hash:string)=>{
   lastRouteRef.current=hash.startsWith("#")?hash:"";
   history.replaceState({sd:sdRef.current},"",hash)},[]);
 const hashForChapter=useCallback((id:string)=>{
   const all=secsRef.current,sec=all.find(s=>s.id===id);
   return chapterHash(sec||{id,title:""} as S,all)},[]);
 const hashForPhoto=useCallback((chapterId:string,photoId:string)=>
   `${hashForChapter(chapterId)}/photo/${encodeURIComponent(photoId)}`,
  [hashForChapter]);
 const openSec=secs.find(s=>s.id===openId)||null;
 const openPhotos=useMemo(()=>openId?bySec(openId):[],[openId,bySec]);
 const openCategory=useCallback((id:string)=>{
   if(chapterSwitchTimer.current)clearTimeout(chapterSwitchTimer.current);
   setChapterClearing(false);
   pushRoute(hashForChapter(id));setOpenId(id);setCurrentIdx(0);setSingleDir(0);
   setChaptersOpen(false);setLight(null)},[pushRoute,hashForChapter]);
 const closeCategory=useCallback(()=>{
   if(chapterSwitchTimer.current)clearTimeout(chapterSwitchTimer.current);
   setChapterClearing(false);
   if(sdRef.current>0){history.back();return}
   if(location.pathname.startsWith("/chapter/")){
     history.pushState({sd:0},"","/");lastRouteRef.current="";setOpenId(null);return}
   replaceRoute(location.pathname);setOpenId(null)},[replaceRoute]);
 const goHome=useCallback(()=>{setChaptersOpen(false);setLight(null);
   if(location.pathname.startsWith("/chapter/")){
     history.pushState({sd:0},"","/");lastRouteRef.current=""}
   else if(location.hash||location.search)pushRoute(location.pathname);
   setOpenId(null);
   requestAnimationFrame(()=>{
     if(lenisRef.current&&!reduced())lenisRef.current.scrollTo(0,{duration:1.15});
     else window.scrollTo({top:0,behavior:reduced()?"auto":"smooth"})})},
  [pushRoute]);
 const switchChapter=(id:string)=>{setChaptersOpen(false);setLight(null);
   if(id===openRef.current)return;
   // Clear the old chapter's photo(s) first, while its title is still
   // showing; only then swap in the new chapter title and photo. The
   // selected Single/Grid view is intentionally left untouched.
   if(chapterSwitchTimer.current)clearTimeout(chapterSwitchTimer.current);
   setChapterClearing(true);
   chapterSwitchTimer.current=setTimeout(()=>{
     // Replace, not push: switching chapters is one visit, so Close
     // exits to home in one click.
     replaceRoute(hashForChapter(id));setOpenId(id);setCurrentIdx(0);setSingleDir(1);
     setChapterClearing(false);chapterSwitchTimer.current=null;
   },reduced()?0:220)};
 const lightHash=useCallback((l:{origin:"chapter"|"selected";chapterId?:string},pid:string)=>
   l.origin==="selected"?`#/selected/photo/${encodeURIComponent(pid)}`
   :`${hashForChapter(l.chapterId||"")}/photo/${encodeURIComponent(pid)}`,
  [hashForChapter]);
 const openLight=useCallback((list:P[],p:P,origin:"chapter"|"selected"="chapter")=>{
   const chapterId=origin==="chapter"?(openRef.current||p.sectionId):undefined;
   pushRoute(lightHash({origin,chapterId},p.id));
   setLightDir(0);
   setLight({list,idx:Math.max(0,list.findIndex(x=>x.id===p.id)),origin,chapterId})},
  [pushRoute,lightHash]);
 const jumpLight=useCallback((idx:number)=>{const l=lightRef.current;if(!l||!l.list.length)return;
   setLightDir(idx>l.idx?1:idx<l.idx?-1:0);
   const next={...l,idx:((idx%l.list.length)+l.list.length)%l.list.length};
   replaceRoute(lightHash(next,next.list[next.idx].id));setLight(next)},
  [replaceRoute,lightHash]);
 const stepLight=useCallback((d:number)=>{const l=lightRef.current;
   if(l)jumpLight(l.idx+d)},[jumpLight]);
 const closeLight=useCallback(()=>{
   if(sdRef.current>0){history.back();return}
   const l=lightRef.current;
   replaceRoute(l&&l.origin==="chapter"&&l.chapterId
     ?hashForChapter(l.chapterId):location.pathname);
   setLight(null)},[replaceRoute,hashForChapter]);
 const lightPhoto=light?light.list[light.idx]:null;
 // Neighbours at stage size, decoded ahead so swiping lands ready.
 useEffect(()=>{if(!light||light.list.length<2)return;
   [-1,1].forEach(d=>{const n=light.list[(light.idx+d+light.list.length)%light.list.length];
     if(n)warmImage(sized(n.url,warmWidth()),srcSet(n.url,[640,960,1280,1600]),"100vw")})},[light]);
 const applyRoute=useCallback((hash:string,initial=false)=>{
   if(!initial&&hash===lastRouteRef.current)return;
   lastRouteRef.current=hash;
   const route=parseRoute(hash);setChaptersOpen(false);
   const allSecs=secsRef.current,allPhotos=photosRef.current;
   const sec=route.kind==="chapter"&&route.chapterRef
     ?resolveChapter(route.chapterRef,allSecs):null;
   if(sec){
     // Canonicalize id/slug/old-name links to the encoded current
     // name in place (no new history entry, Back still exits).
     const canonical=chapterHash(sec,allSecs)+
       (route.photoId?`/photo/${encodeURIComponent(route.photoId)}`:"")+
       (route.view==="grid"?"?view=grid":"");
     if(canonical!==hash)replaceRoute(canonical);
     const list=allPhotos.filter(x=>x.sectionId===sec.id);
     setOpenId(sec.id);if(route.view)setChapterView(route.view);
     const idx=route.photoId?list.findIndex(x=>x.id===route.photoId):-1;
     setCurrentIdx(idx>=0?idx:0);setSingleDir(0);setLight(null);
     return}
   if(route.kind==="selected"&&route.photoId){
     const photo=allPhotos.find(x=>x.id===route.photoId);
     if(photo){
       const favs=allPhotos.filter(x=>x.favorite);
       let list=favs.length?favs.slice(0,12)
         :allSecs.map(sec=>allPhotos.find(x=>x.sectionId===sec.id)).filter(Boolean) as P[];
       if(!list.some(x=>x.id===photo.id))
         list=allPhotos.filter(x=>x.sectionId===photo.sectionId);
       setOpenId(null);
       setLight({list,idx:Math.max(0,list.findIndex(x=>x.id===photo.id)),origin:"selected"});
       return}}
   setLight(null);setOpenId(null);
   const anchor=hash.replace("#","");
   if(["work","about"].includes(anchor))
     setTimeout(()=>scrollSection(anchor),initial?350:60);
 },[scrollSection,replaceRoute]);
 useEffect(()=>{const sd=(history.state as any)?.sd;
   if(typeof sd==="number")sdRef.current=sd;
   else history.replaceState({sd:0},"",location.href)},[]);
 // popstate covers back/forward; hashchange covers a pasted/edited
 // hash or a #/chapter/<name> link clicked while already on the page
 // (pushState/replaceState fire neither). Before content loads both
 // stand down — the initial apply below reads the then-current hash.
 useEffect(()=>{const onPop=(e:PopStateEvent)=>{
     sdRef.current=typeof (e.state as any)?.sd==="number"?(e.state as any).sd:0;
     if(routeReady.current)applyRoute(location.hash)};
   const onHash=()=>{if(routeReady.current)applyRoute(location.hash)};
   addEventListener("popstate",onPop);
   addEventListener("hashchange",onHash);
   return ()=>{removeEventListener("popstate",onPop);
     removeEventListener("hashchange",onHash)}},
  [applyRoute]);
 useEffect(()=>{if(!loaded||routeReady.current)return;routeReady.current=true;
   if(preview&&!location.hash.startsWith("#/")){
     const sec=secsRef.current.find(s=>s.id===preview.sectionId);
     if(sec){applyRoute(chapterHash(sec,secsRef.current),true);return}}
   if(initialChapterId&&!location.hash.startsWith("#/"))return;
   applyRoute(location.hash,true)},[loaded,applyRoute,preview,initialChapterId]);
 useEffect(()=>{document.documentElement.style.overflow=(openId||light||chaptersOpen)?"hidden":"";
   return ()=>{document.documentElement.style.overflow=""}},[openId,light,chaptersOpen]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){if(light)closeLight();
     else if(chaptersOpen)setChaptersOpen(false);
     else if(openId)closeCategory()}
   if(light&&e.key==="ArrowLeft")stepLight(-1);
   if(light&&e.key==="ArrowRight")stepLight(1);
   if(!light&&!chaptersOpen&&openId&&chapterView==="single"){
     const list=photosRef.current.filter(x=>x.sectionId===openId);
     const go=(idx:number)=>{setCurrentIdx(idx);
       if(list[idx])replaceRoute(hashForPhoto(openId,list[idx].id))};
     if(e.key==="ArrowLeft"){setSingleDir(-1);
       go(Math.max(0,currentIdx-1))}
     if(e.key==="ArrowRight"){setSingleDir(1);
       if(currentIdx>=list.length-1){
         const all=secsRef.current;const at=all.findIndex(x=>x.id===openId);
         const nx=all[(at+1)%all.length];
         if(nx&&nx.id!==openId)setTimeout(()=>switchChapter(nx.id),0)}
       else go(currentIdx+1)}}};
  addEventListener("keydown",key);return ()=>removeEventListener("keydown",key)},
  [light,openId,chaptersOpen,chapterView,currentIdx,closeCategory,
   closeLight,stepLight,replaceRoute,hashForPhoto]);
 const previewIdx=openPhotos.length
   ?((currentIdx%openPhotos.length)+openPhotos.length)%openPhotos.length:0;
 const previewPhoto=openPhotos[previewIdx]||null;
 useEffect(()=>{if(!openId||chapterView!=="single"||openPhotos.length<2)return;
   [-1,1].forEach(d=>{const n=openPhotos[(previewIdx+d+openPhotos.length)%openPhotos.length];
     if(n)warmImage(sized(n.url,warmWidth()),srcSet(n.url,[640,960,1280,1600]),"100vw")})},
  [openId,chapterView,previewIdx,openPhotos]);
 /* OG motion (restored): Lenis smooth scroll + GSAP reveals and
    cover parallax on home; spreads rise/parallax inside chapter.
    Stands down for reduced motion; Lenis stops while overlays open. */
 useEffect(()=>{if(reduced()||!loaded)return;
  let cancelled=false;let cleanup:(()=>void)|undefined;
  // GSAP + Lenis load after first paint, off the critical path.
  Promise.all([import("gsap"),import("gsap/ScrollTrigger"),import("lenis")])
   .then(([{default:gsap},{ScrollTrigger},{default:Lenis}])=>{
    if(cancelled)return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis=new Lenis({lerp:.1,smoothWheel:true,wheelMultiplier:1});
    lenisRef.current=lenis;lenis.on("scroll",ScrollTrigger.update);
    const raf=(t:number)=>lenis.raf(t*1000);gsap.ticker.add(raf);gsap.ticker.lagSmoothing(0);
    const ctx=gsap.context(()=>{
     gsap.utils.toArray<HTMLElement>(".reveal").forEach(el=>{
       gsap.from(el,{y:26,opacity:0,duration:.95,ease:"power3.out",
         clearProps:"transform,opacity",
         scrollTrigger:{trigger:el,start:"top 90%",once:true}})});
     gsap.from(".bk-ring",{opacity:0,duration:1.15,ease:"power2.out",
       clearProps:"opacity",
       scrollTrigger:{trigger:".bk-contents",start:"top 78%",once:true}});
    });
    cleanup=()=>{ctx.revert();gsap.ticker.remove(raf);lenis.destroy();lenisRef.current=null};
   }).catch(()=>{/* native scroll still works */});
  return ()=>{cancelled=true;cleanup?.()}},[loaded]);
 useEffect(()=>{const l=lenisRef.current;if(!l)return;
   if(openId||light||chaptersOpen)l.stop();else l.start()},
  [openId,light,chaptersOpen]);
 const chapterRgb=useDominant(previewPhoto);
 const lightRgb=useDominant(lightPhoto);
 const cover=secs.length?bySec(secs[0].id)[0]:null;
 const aboutPhoto=photos.find(x=>x.caption==="Fatherly Love")
   ||bySec("people-moments")[0]||photos[0]||null;
 // Admin-chosen About background wins; empty keeps the automatic photo.
 const aboutBgUrl=profile.aboutImageUrl||aboutPhoto?.url||"";
 const aboutBgCrop=profile.aboutImageUrl?profile.aboutCrop
   :aboutPhoto?cropOf(aboutPhoto):undefined;
 const secTitle=(id:string)=>secs.find(x=>x.id===id)?.title||"";
 const nextSec=openSec?secs[(secs.indexOf(openSec)+1)%secs.length]:null;
 const atLast=openPhotos.length>0&&previewIdx===openPhotos.length-1;
 const stepChapterPhoto=(d:number)=>{
   if(d>0&&atLast&&nextSec&&nextSec.id!==openSec?.id){switchChapter(nextSec.id);return}
   setSingleDir(d>0?1:-1);
   const idx=Math.min(openPhotos.length-1,Math.max(0,previewIdx+d));
   setCurrentIdx(idx);
   // Keep the URL on the photo being viewed (replace, not push, so
   // Close/Back still exits the chapter in one step).
   if(openSec&&openPhotos[idx])
     replaceRoute(hashForPhoto(openSec.id,openPhotos[idx].id))};

 const favorites=photos.filter(x=>x.favorite).slice(0,12);
 const places=useMemo(()=>{
  const m=new Map<string,P[]>();
  for(const ph of photos){
   const loc=(ph.location||"").trim();if(!loc)continue;
   if(!m.has(loc))m.set(loc,[]);m.get(loc)!.push(ph)}
  return [...m.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
 },[photos]);

 return <main className="bk" aria-busy={!loaded}
  onContextMenu={e=>{if((e.target as HTMLElement).closest("img"))e.preventDefault()}}
  onDragStart={e=>{if((e.target as HTMLElement).closest("img"))e.preventDefault()}}>
  <h1 className="bk-sr">{profile.name} Photography</h1>
  {/* Main showcase: chapter titles, background follows scroll */}
  {loaded&&secs.length>0
   ?<Showcase items={secs.map(sec=>({sec,photo:bySec(sec.id)[0]})).filter(x=>x.photo)}
      name={profile.name}
      onOpen={openCategory} onHome={goHome}
      onChapters={()=>setChaptersOpen(true)}
      onAbout={()=>scrollSection("about")}/>
   :<div className="bk-cover-empty" aria-hidden="true"/>}
  {(!loaded&&loadError||loaded&&secs.length===0)&&
    <button className="bk-retry" onClick={load}>
      Couldn’t load photos — tap to retry</button>}

  {/* Contents: the spinning ring */}
  <section className="bk-contents reveal" id="work" aria-label="Chapters">
    <SiteHeader name={profile.name} onHome={goHome} onChapters={()=>setChaptersOpen(true)} onAbout={()=>scrollSection("about")}/>
    <div className="bk-sec-head"><h2>Chapters</h2></div>
    {loaded&&secs.length>0
      ?<ChapterRing items={secs.map(sec=>({sec,photo:bySec(sec.id)[0]})).filter(x=>x.photo)}
          onOpen={id=>{const ph=bySec(id)[0];
            if(reduced()||!ph){openCategory(id);return}
            setExpand({id,photo:ph,title:secTitle(id)});
            setTimeout(()=>{openCategory(id);
              setTimeout(()=>setExpand(null),450)},720)}}/>
      :<div className="bk-ring bk-ring-loading" aria-hidden="true"/>}
  </section>

  <section className="bk-about reveal" id="about">
    {aboutBgUrl&&<div className="bk-about-bg" aria-hidden="true">
      <Img src={sized(aboutBgUrl,1600)}
        srcSet={srcSet(aboutBgUrl,[960,1280,1600,2000])} sizes="100vw"
        alt="" crop={aboutBgCrop} loading="lazy"/></div>}
    <div className="bk-about-grid">
      <div>
        <h2>About</h2>
        {profile.title&&<p className="bk-about-role">{profile.title}</p>}
        {profile.bio.split(/\n\s*\n/).map((para,i)=>
          <p key={i}>{para.trim()}</p>)}
        <p className="bk-about-links"><a href="/contact">Contact</a>
          <a href={profile.instagramUrl}>{instagramHandle(profile.instagramUrl)}</a></p>
      </div>
      <figure>
        <img className="bk-headshot" draggable={false}
          src={profile.profileImageUrl||"/headshot.svg"}
          alt={profile.name} loading="lazy"
          style={profile.profileImageUrl?{
            objectPosition:`${profile.profileCrop.x}% ${profile.profileCrop.y}%`,
            transform:`scale(${profile.profileCrop.zoom})`,
            transformOrigin:`${profile.profileCrop.x}% ${profile.profileCrop.y}%`}
           :undefined}/>
      </figure>
    </div>
  </section>


  {/* Selected works: only Sabrina's admin favorites, never auto-picked.
      With none marked, the section simply does not appear. */}
  {favorites.length>0&&<section className="bk-selected reveal" id="selected"
    aria-label="Selected works">
    <div className="bk-sec-head"><h2>Selected works</h2></div>
    <div className="bk-selected-grid">
     {favorites.map(ph=>(
      <a key={ph.id} href={`#/selected/photo/${encodeURIComponent(ph.id)}`}
        aria-label={displayTitle(ph)?`View ${displayTitle(ph)}`:"View photograph"}
        onClick={e=>{if(plainClick(e)){e.preventDefault();
          openLight(favorites,ph,"selected")}}}>
       <Img src={sized(ph.url,640)} srcSet={srcSet(ph.url,[400,640,960])}
         sizes="(max-width:640px) 50vw,25vw" alt={photoAlt(ph)}
         crop={cropOf(ph)} loading="lazy" naturalAspect
         aspectRatio={(photoRatios as Record<string,number>)[ph.id]}/>
       {(displayTitle(ph)||displayLocation(ph))&&<span className="bk-grid-cap">
         {displayTitle(ph)}
         {displayLocation(ph)&&<span className="bk-where">
           {displayTitle(ph)?" — ":""}{displayLocation(ph)}</span>}</span>}
      </a>))}
    </div>
  </section>}

  {/* Index: real text for readers and crawlers — chapters, places,
      competition entries, prints. Locations are Sabrina's own labels;
      no map pins are invented from them. */}
  {loaded&&secs.length>0&&<section className="bk-index reveal" id="index"
    aria-label="Index">
    <div className="bk-index-grid">
     <div>
      <h2>Chapters</h2>
      <ul>{secs.map(sec=>(
       <li key={sec.id}>
        <a href={`/chapter/${chapterSlug(sec.title)}`}
          onClick={e=>{if(plainClick(e)){e.preventDefault();openCategory(sec.id)}}}>
         {sec.title}</a>
        <span> {bySec(sec.id).length} photographs</span>
        <p>{bySec(sec.id).map(ph=>displayTitle(ph)).filter(Boolean).join(" · ")}</p>
       </li>))}</ul>
     </div>
     <div>
      <h2>Places</h2>
      <ul>{places.map(([loc,list])=>(
       <li key={loc}><details>
        <summary>{loc} <span>{list.length}</span></summary>
        <p>{list.map(ph=>displayTitle(ph)).filter(Boolean).join(" · ")}</p>
       </details></li>))}</ul>
     </div>
     <div>
      <h2>Competition entries</h2>
      <ul>
       <li>Sony World Photography Awards — Single Image</li>
       <li>Siena International Photo Awards</li>
       <li>Share the Experience</li>
      </ul>
      <h2>Prints &amp; licensing</h2>
      <p>Most photographs are available as prints, and licensing is
       available for editorial and commercial use.</p>
      <p><a href="/prints">Order a print or license a photo</a></p>
     </div>
    </div>
  </section>}

  <SiteFooter name={profile.name} instagramUrl={profile.instagramUrl}/>

  {expand&&<div className="bk-expand" aria-hidden="true">
    <Img src={sized(expand.photo.url,1200)}
      srcSet={srcSet(expand.photo.url,[640,960,1280,1600])} sizes="100vw"
      alt="" crop={cropOf(expand.photo)} loading="eager" fetchPriority="high"/>
    <span className="bk-expand-title">{expand.title}</span>
  </div>}

  {/* Chapter: two views only — Single and Grid. */}
  {openSec&&<div ref={chapterRef} data-lenis-prevent
    className={`bk-chapter bk-chapter-${chapterView}`} role="dialog"
    aria-modal="true" aria-label={openSec.title}
    style={{backgroundColor:tinted(chapterRgb,.30)}}>
    <SiteHeader dark name={profile.name} onHome={goHome}
      onChapters={()=>setChaptersOpen(true)}
      onAbout={()=>{closeCategory();setTimeout(()=>scrollSection("about"),80)}}
      onClose={closeCategory}/>
    <div className="bk-chapter-head">
      <div className="bk-chapter-title-row">
        <h2>{openSec.title}</h2>
        <span className="bk-view-switch" role="group" aria-label="Chapter view">
          {(["single","grid"] as const).map(v=>
            <button key={v} className={chapterView===v?"on":""}
              aria-pressed={chapterView===v}
              onClick={()=>{setChapterView(v);
                replaceRoute(v==="grid"
                  ?`${hashForChapter(openSec.id)}?view=grid`
                  :previewPhoto
                    ?hashForPhoto(openSec.id,previewPhoto.id)
                    :hashForChapter(openSec.id))}}>
              {v==="single"?"Single":"Grid"}</button>)}
        </span>
      </div>
    </div>
    {chapterClearing?<div className="bk-single" aria-hidden="true"/>
    :chapterView==="single"
    ?(previewPhoto
      ?<div className="bk-single">
        <div className="bk-single-stage">
          {openPhotos.length>1&&<>
            <button className="bk-lb-nav bk-lb-prev" aria-label="Previous photo"
              disabled={previewIdx===0}
              onClick={()=>stepChapterPhoto(-1)}><ChevLeft/></button>
            {atLast&&nextSec&&nextSec.id!==openSec.id
             ?<button className="bk-next-chapter"
                onClick={()=>switchChapter(nextSec.id)}>
                Next: {nextSec.title}<ChevRight/></button>
             :<button className="bk-lb-nav bk-lb-next" aria-label="Next photo"
                onClick={()=>stepChapterPhoto(1)}><ChevRight/></button>}</>}
          <ZoomStage key={openSec.id} direction={singleDir}
            crop={cropOf(previewPhoto)}
            src={sized(previewPhoto.url,1400)}
            srcSet={srcSet(previewPhoto.url,[640,960,1280,1800,2400])}
            sizes="100vw" thumb={sized(previewPhoto.url,200)}
            alt={photoAlt(previewPhoto)}
            onSwipe={stepChapterPhoto}
            onZoom={z=>setZoomPct(Math.round(z*100))}
            controlsRef={zoomControls}/>
        </div>
        <CaptionBar photo={previewPhoto} idx={previewIdx}
          total={openPhotos.length} zoomPct={zoomPct} direction={singleDir}
          controlsRef={zoomControls}/>
      </div>
      :<p className="bk-empty">No photos in this chapter yet.</p>)
    :<>
      <GridView photos={openPhotos}
        photoHref={ph=>hashForPhoto(openSec.id,ph.id)}
        onPick={i=>{setSingleDir(i>previewIdx?1:i<previewIdx?-1:0);
          setCurrentIdx(i);setChapterView("single");
          if(openPhotos[i])
            replaceRoute(hashForPhoto(openSec.id,openPhotos[i].id))}}/>
      {nextSec&&nextSec.id!==openSec.id&&<div className="bk-chapter-end">
        <button onClick={()=>switchChapter(nextSec.id)}>
          <span className="bk-next-label">Next chapter</span>
          <span className="bk-next-title">{nextSec.title}</span>
        </button>
      </div>}
    </>}
  </div>}

  {chaptersOpen&&<div ref={chaptersRef} className="bk-chapters" data-lenis-prevent role="dialog" aria-modal="true"
    aria-label="Chapters">
    <button className="bk-close-x bk-chapters-close" autoFocus
      aria-label="Close chapters"
      onClick={()=>setChaptersOpen(false)}><Ico d="M6 6l12 12M18 6L6 18"/></button>
    <ul>{secs.map(sec=>(
      <li key={sec.id} style={{animationDelay:`${secs.indexOf(sec)*60}ms`}}>
        <a className={sec.id===openId?"on":""}
          href={hashForChapter(sec.id)}
          aria-current={sec.id===openId?"true":undefined}
          onClick={e=>{if(!plainClick(e))return;e.preventDefault();
            if(openId)switchChapter(sec.id);
            else{setChaptersOpen(false);openCategory(sec.id)}}}>
          {sec.title}</a></li>))}
    </ul>
  </div>}

  {light&&lightPhoto&&<div ref={lightRefEl} className="bk-lightbox" role="dialog" aria-modal="true"
    aria-label={displayTitle(lightPhoto)||"Photograph"}
    style={{backgroundColor:tinted(lightRgb,.22)}} onClick={closeLight}>
    <button className="bk-close-x bk-lb-close" autoFocus aria-label="Close photo"
      onClick={e=>{e.stopPropagation();closeLight()}}>
      <Ico d="M6 6l12 12M18 6L6 18"/></button>
    <div className="bk-single-stage">
      {light.list.length>1&&<>
        <button className="bk-lb-nav bk-lb-prev" aria-label="Previous photo"
          onClick={e=>{e.stopPropagation();stepLight(-1)}}><ChevLeft/></button>
        <button className="bk-lb-nav bk-lb-next" aria-label="Next photo"
          onClick={e=>{e.stopPropagation();stepLight(1)}}><ChevRight/></button></>}
      <ZoomStage direction={lightDir} src={sized(lightPhoto.url,1400)}
        srcSet={srcSet(lightPhoto.url,[640,960,1280,1800,2400])} sizes="100vw"
        thumb={sized(lightPhoto.url,200)} alt={photoAlt(lightPhoto)}
        onSwipe={stepLight} onZoom={z=>setZoomPct(Math.round(z*100))}
        controlsRef={zoomControls}/>
    </div>
    <div onClick={e=>e.stopPropagation()}>
      <CaptionBar photo={lightPhoto} idx={light.idx} total={light.list.length}
        zoomPct={zoomPct} direction={lightDir} controlsRef={zoomControls}/>
    </div>
  </div>}
  {preview&&<div className="bk-preview-bar" role="status">
    <span>Preview · {preview.title}
      {preview.hidden?" · hidden from the public site":" · as shown publicly"}
      {" "}· only you can see this</span>
    <a href="/admin">Back to admin</a>
  </div>}
 </main>;
}

"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "./globals.css";
type P={id:string;sectionId:string;url:string;caption:string;location:string;date:string;favorite?:boolean;hidden?:boolean;camera?:string;exif?:string};
type S={id:string;title:string;subtitle:string;coverX?:number;coverY?:number;coverZoom?:number};
const sized=(u:string,w:number)=>u.includes("static.wixstatic.com")
 ?u.replace(/w_\d+,h_\d+/g,`w_${w},h_${w}`).replace(/q_\d+/g,"q_82"):u;
// Responsive variants: phones download a phone-sized photo, not the
// desktop one (hero was 1600px/~420KB on a 390px screen, Dec 28 2026).
const srcSet=(u:string,ws:number[])=>u.includes("static.wixstatic.com")
 ?ws.map(w=>`${sized(u,w)} ${w}w`).join(", "):undefined;
const reduced=()=>typeof window!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
// Theme chapters (Dec 27, 2026) so the loading skeleton shows true
// titles in place instead of swapping on load. Places are photo tags.
const EXPECTED=[["Coastlines",21],["Mountains & Altitude",18],["Cities",18],
["Golden Hour",13],["People & Moments",17],["Details",23]] as const;
const Ico=({d}:{d:string})=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);
const ArrowLeft=()=><Ico d="M19 12H5m6-7-7 7 7 7"/>;
const ArrowRight=()=><Ico d="M5 12h14m-6-7 7 7-7 7"/>;
const ChevLeft=()=><Ico d="m14 6-6 6 6 6"/>;
const ChevRight=()=><Ico d="m10 6 6 6-6 6"/>;
const CloseIco=()=><Ico d="M6 6l12 12M18 6L6 18"/>;
const GridIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>
 <rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>);
const IgIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>
 <circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>);
const MailIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>);
// Non-destructive cover crop: focal point + zoom saved per section.
const coverStyle=(sec?:S|null):React.CSSProperties=>{
 const x=Math.min(100,Math.max(0,sec?.coverX??50));
 const y=Math.min(100,Math.max(0,sec?.coverY??50));
 const z=Math.min(2.5,Math.max(1,sec?.coverZoom??1));
 return{objectPosition:`${x}% ${y}%`,transform:`scale(${z})`,
   transformOrigin:`${x}% ${y}%`}};
const scrollTo=(id:string)=>document.getElementById(id)?.scrollIntoView(
 {behavior:reduced()?"auto":"smooth"});
/* Shimmer + blur-up loading (Dec 27, 2026): a warm cream shimmer fills
   the exact frame while the photo loads, a tiny blurred copy sits over
   it, and the sharp image crossfades in only after it has decoded —
   no pop, no white flash, no layout shift. The shimmer sweep animates
   only near the viewport (IntersectionObserver) so a long stream of
   placeholders never repaints offscreen. No spinner, ever. */
function BlurImg({src,srcSet:imgSrcSet,sizes,thumb,alt,className,style,loading,fetchPriority,draggable,imgRef}:
 {src:string;srcSet?:string;sizes?:string;thumb?:string;alt:string;className?:string;style?:React.CSSProperties;
  loading?:"lazy"|"eager";fetchPriority?:"high"|"low"|"auto";draggable?:boolean;
  imgRef?:(el:HTMLImageElement|null)=>void}){
 const [on,setOn]=useState(false); const [near,setNear]=useState(false);
 // Wix occasionally 400s a resized variant under load (seen Dec 27
 // 2026 audit; the same URL returns 200 on retry). One cache-busted
 // retry instead of a permanently shimmering/broken frame.
 const [retry,setRetry]=useState(0);
 const wrapRef=useRef<HTMLSpanElement>(null);
 const reveal=useCallback((el:HTMLImageElement)=>{
   if(el.decode)el.decode().then(()=>setOn(true)).catch(()=>setOn(true));
   else setOn(true)},[]);
 const refCb=useCallback((el:HTMLImageElement|null)=>{imgRef?.(el);
   if(el&&el.complete&&el.naturalWidth>0)reveal(el)},[imgRef,reveal]);
 useEffect(()=>{if(on)return;const el=wrapRef.current;if(!el)return;
   if(typeof IntersectionObserver==="undefined"){setNear(true);return}
   const io=new IntersectionObserver(es=>setNear(es.some(e=>e.isIntersecting)),
     {rootMargin:"240px"});
   io.observe(el);return ()=>io.disconnect()},[on]);
 return <span ref={wrapRef}
   className={`blur-wrap${on?" loaded":""}${near&&!on?" shimmering":""}`}>
   {!on&&<span className="blur-shimmer" aria-hidden="true"/>}
   {thumb&&thumb!==src&&<img className="blur-thumb" src={thumb} alt=""
     aria-hidden="true" decoding="async" draggable={false} loading={loading}/>}
   <img ref={refCb} className={`blur-main${className?" "+className:""}`}
     src={retry?`${src}${src.includes("?")?"&":"?"}retry=${retry}`:src}
     srcSet={retry?undefined:imgSrcSet} sizes={sizes}
     alt={alt} style={style} loading={loading}
     fetchPriority={fetchPriority} draggable={draggable} decoding="async"
     onError={()=>{if(retry<1)setTimeout(()=>setRetry(1),600)}}
     onLoad={e=>reveal(e.currentTarget)}/>
 </span>;
}
/* Warm the browser cache + decoder ahead of the scroll direction so
   the shimmer is rarely seen. Low priority: never competes with the
   photo on screen. */
const warmed=new Set<string>();
const warmImage=(url:string,ss?:string,sizes?:string)=>{
 const key=ss?`${url}|${sizes||""}`:url;
 if(!url||warmed.has(key))return;warmed.add(key);
 const im=new Image();(im as any).fetchPriority="low";im.decoding="async";
 if(ss){im.srcset=ss;if(sizes)im.sizes=sizes}
 im.src=url;if(im.decode)im.decode().catch(()=>{})};
const thumbOf=(u:string)=>sized(u,48);
/* Gallery stream feel — tweak these to change intensity.
   lerp: lower = floatier glide. focusScale: how much the centered
   photo grows vs neighbours. parallax: px the image drifts inside
   its frame. snapRange: fraction of viewport within which the
   stream gently centers a photo when it settles. */
const STREAM={lerp:.085,dragLerp:.38,momentum:16,snapRange:.20,
 focusScale:.055,parallax:16,dim:.42,desat:.30};
const StreamIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3" y="6" width="5" height="12" rx="1"/><rect x="10" y="6" width="5" height="12" rx="1"/>
 <path d="M19 6v12"/></svg>);
// Deep links: #/chapter/<id> · #/chapter/<id>/photo/<id> (?view=grid)
//             #/selected/photo/<id>  (opened from the favorites strip)
type Route={kind:"home"|"chapter"|"selected";chapterId?:string;photoId?:string;view?:"grid"|"stream"};
const parseRoute=(hash:string):Route=>{
 const dec=(v:string)=>{try{return decodeURIComponent(v)}catch{return v}};
 let m=hash.match(/^#\/chapter\/([^/?]+)(?:\/photo\/([^/?]+))?(?:\?view=(grid|stream))?$/);
 if(m)return{kind:"chapter",chapterId:dec(m[1]),photoId:m[2]?dec(m[2]):undefined,
   view:(m[3] as "grid"|"stream"|undefined)||"stream"};
 m=hash.match(/^#\/selected\/photo\/([^/?]+)$/);
 if(m)return{kind:"selected",photoId:dec(m[1])};
 return{kind:"home"}};
const chapterHash=(id:string,view?:"grid"|"stream")=>
 `#/chapter/${encodeURIComponent(id)}${view==="grid"?"?view=grid":""}`;

/* Lightbox zoom stage: pinch, double-tap/click, wheel, drag-pan when
   zoomed, swipe to step when not. Remounted per photo (key) so zoom
   always resets on navigation. */
function ZoomStage({src,srcSet:imgSrcSet,sizes,thumb,alt,onSwipe}:{src:string;srcSet?:string;sizes?:string;thumb?:string;alt:string;onSwipe:(d:number)=>void}){
 const [imgOn,setImgOn]=useState(false);
 const [retry,setRetry]=useState(0); // one retry on transient Wix 400s
 const [t,setT]=useState({s:1,x:0,y:0}); const [anim,setAnim]=useState(false);
 const stageRef=useRef<HTMLDivElement>(null); const imgRef=useRef<HTMLImageElement>(null);
 const tRef=useRef(t); tRef.current=t;
 const pointers=useRef(new Map<number,{x:number;y:number}>());
 const gesture=useRef<{dist:number;s:number;cx:number;cy:number;x:number;y:number}|null>(null);
 const drag=useRef<{x:number;y:number;tx:number;ty:number;t0:number;moved:number}|null>(null);
 const lastTap=useRef<{t:number;x:number;y:number}|null>(null);
 const clampT=useCallback((n:{s:number;x:number;y:number})=>{
   const s2=Math.min(4,Math.max(1,n.s));
   if(s2<=1.01)return{s:1,x:0,y:0};
   const st=stageRef.current,im=imgRef.current;
   const maxX=st&&im?Math.max(0,(im.offsetWidth*s2-st.clientWidth)/2)+48:400;
   const maxY=st&&im?Math.max(0,(im.offsetHeight*s2-st.clientHeight)/2)+48:400;
   return{s:s2,x:Math.min(maxX,Math.max(-maxX,n.x)),y:Math.min(maxY,Math.max(-maxY,n.y))}},[]);
 const zoomAt=useCallback((clientX:number,clientY:number,target:number,animate=true)=>{
   const st=stageRef.current;if(!st)return;const r=st.getBoundingClientRect();
   const mx=clientX-(r.left+r.width/2),my=clientY-(r.top+r.height/2);
   const cur=tRef.current;const ns=Math.min(4,Math.max(1,target));
   setAnim(animate&&!reduced());
   setT(clampT({s:ns,x:mx-(mx-cur.x)*(ns/cur.s),y:my-(my-cur.y)*(ns/cur.s)}))},[clampT]);
 const zoomStep=useCallback((f:number)=>{
   const st=stageRef.current;if(!st)return;const r=st.getBoundingClientRect();
   zoomAt(r.left+r.width/2,r.top+r.height/2,tRef.current.s*f)},[zoomAt]);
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
 return <div ref={stageRef}
   className={`lb-stage${t.s>1?" zoomed":""}${imgOn?"":" lb-loading"}`}
   onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
   onPointerCancel={onUp} onClick={e=>e.stopPropagation()}>
  {!imgOn&&<span className="lb-shimmer" aria-hidden="true"/>}
  {thumb&&!imgOn&&<img className="lb-blur" src={thumb} alt="" aria-hidden="true" draggable={false}/>}
  <img ref={imgRef} alt={alt} draggable={false}
    src={retry?`${src}${src.includes("?")?"&":"?"}retry=${retry}`:src}
    srcSet={retry?undefined:imgSrcSet} sizes={sizes}
    onError={()=>{if(retry<1)setTimeout(()=>setRetry(1),600)}}
    className={imgOn?"lb-main on":"lb-main"}
    onLoad={e=>{const el=e.currentTarget;
      if(el.decode)el.decode().then(()=>setImgOn(true)).catch(()=>setImgOn(true));
      else setImgOn(true)}}
    style={{transform:`translate(${t.x}px,${t.y}px) scale(${t.s})`,
      transition:anim?"transform .38s cubic-bezier(.22,1,.36,1)":"none"}}/>
  <div className="lb-zoom" onPointerDown={e=>e.stopPropagation()}
    onClick={e=>e.stopPropagation()} role="group" aria-label="Zoom controls">
    <button aria-label="Zoom out" disabled={t.s<=1} onClick={()=>zoomStep(1/1.5)}>
      <Ico d="M5 12h14"/></button>
    <button className="lb-zoom-pct" aria-label="Reset zoom"
      onClick={()=>{setAnim(!reduced());setT({s:1,x:0,y:0})}}>
      {Math.round(t.s*100)}%</button>
    <button aria-label="Zoom in" disabled={t.s>=4} onClick={()=>zoomStep(1.5)}>
      <Ico d="M12 5v14M5 12h14"/></button>
  </div>
 </div>;
}


/* Spinning chapter ring (Dec 28, 2026): replaces the Work grid.
   Chapter covers ride a circle — drag to spin with inertia, it
   settles snapped with one chapter at top, slow auto-rotate when
   idle, center preview opens the chapter at top. Transform-only
   rAF; reduced motion = no auto-spin, instant snap. */
function ChapterRing({items,onOpen}:{items:{sec:S;photo:P;count:number}[];
 onOpen:(id:string)=>void}){
 const n=items.length,step=n?360/n:360;
 const wrapRef=useRef<HTMLDivElement>(null);
 const angle=useRef(0),vel=useRef(0),target=useRef<number|null>(null);
 const drag=useRef<{a0:number;ang0:number;last:number;t:number;moved:number}|null>(null);
 const hover=useRef(false);
 const [active,setActive]=useState(0);
 const activeRef=useRef(0);
 const norm=(a:number)=>((a%360)+360)%360;
 const idxOf=(a:number)=>n?((Math.round(-a/step)%n)+n)%n:0;
 useEffect(()=>{if(!n)return;let raf=0,last=performance.now();
  const frame=(now:number)=>{raf=requestAnimationFrame(frame);
   const dt=Math.min(50,now-last)/1000;last=now;
   if(drag.current){/* angle set by pointer */}
   else if(target.current!==null){
     const d=target.current-angle.current;
     if(Math.abs(d)<.08){angle.current=target.current;target.current=null}
     else angle.current+=d*(reduced()?1:Math.min(1,dt*7))}
   else if(Math.abs(vel.current)>2){
     angle.current+=vel.current*dt;vel.current*=Math.pow(.12,dt);
     if(Math.abs(vel.current)<=14){vel.current=0;
       target.current=Math.round(angle.current/step)*step}}
   else if(!reduced()&&!hover.current)angle.current+=4.5*dt;
   const el=wrapRef.current;
   if(el)el.style.setProperty("--ring-angle",`${angle.current}deg`);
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
   let t=-i*step;const cur=angle.current;
   t=cur+(((t-cur)%360)+540)%360-180;target.current=t};
 const onDown=(e:React.PointerEvent)=>{
   if((e.target as HTMLElement).closest(".ring-center"))return;
   drag.current={a0:centerAngle(e),ang0:angle.current,
     last:centerAngle(e),t:performance.now(),moved:0};
   vel.current=0;target.current=null;
   (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)};
 const onMove=(e:React.PointerEvent)=>{const d=drag.current;if(!d)return;
   const a=centerAngle(e);let da=a-d.a0;
   if(da>180)da-=360;if(da<-180)da+=360;
   d.moved=Math.max(d.moved,Math.abs(da));
   let stepDa=a-d.last;if(stepDa>180)stepDa-=360;if(stepDa<-180)stepDa+=360;
   const now=performance.now(),dt=Math.max(1,now-d.t);
   vel.current=vel.current*.6+(stepDa/dt*1000)*.4;d.last=a;d.t=now;
   angle.current=d.ang0+da};
 const onUp=()=>{const d=drag.current;drag.current=null;if(!d)return;
   if(d.moved<3){vel.current=0;return}
   if(Math.abs(vel.current)<=14){vel.current=0;
     target.current=Math.round(angle.current/step)*step}};
 const cur=items[active];
 return <div ref={wrapRef} className="chapter-ring" role="group"
   aria-label="Chapters — drag to spin, tap to open" tabIndex={0}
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
  <div className="chapter-ring-guide" aria-hidden="true"/>
  <div className="chapter-ring-rotor">
   {items.map(({sec,photo},i)=>(
    <button key={sec.id} type="button"
      className={`ring-item${i===active?" on":""}`}
      style={{"--a":`${i*step}deg`} as React.CSSProperties}
      aria-label={i===active?`Open ${sec.title}`:`Spin to ${sec.title}`}
      onClick={e=>{if(drag.current)return;
        if(i===activeRef.current)onOpen(sec.id);else spinTo(i)}}>
      <span className="ring-item-inner">
        <img src={sized(photo.url,400)} srcSet={srcSet(photo.url,[256,400,560])} sizes="(max-width:640px) 34vw, 220px" alt="" draggable={false}
          loading={i===0?"eager":"lazy"} fetchPriority={i===0?"high":"low"} decoding="async"/>
        <span className="ring-item-label">{sec.title}</span>
      </span>
    </button>))}
  </div>
  <button type="button" className="ring-center"
    aria-label={`Open ${cur.sec.title} chapter`}
    onClick={()=>onOpen(cur.sec.id)}>
    <img key={cur.photo.id} src={sized(cur.photo.url,560)} srcSet={srcSet(cur.photo.url,[400,560,800])} sizes="(max-width:640px) 56vw, 360px" alt=""
      draggable={false} decoding="async"/>
    <span className="ring-center-veil" aria-hidden="true"/>
    <span className="ring-center-title">{cur.sec.title}</span>
    <span className="ring-center-meta">{cur.count} photos · tap to open</span>
  </button>
 </div>;
}

export type InitialContent={sections:S[];photos:P[]}|null;
const publicOnly=(d:InitialContent)=>{
 if(!d)return{secs:[] as S[],photos:[] as P[]};
 const ids=new Set(d.sections.map(x=>x.id));
 const pub=d.photos.filter(x=>!x.hidden&&!!x.sectionId&&ids.has(x.sectionId));
 return{secs:d.sections.filter(x=>pub.some(y=>y.sectionId===x.id)),photos:pub}};
export default function Home({initial=null}:{initial?:InitialContent}){
 const [seeded]=useState(()=>publicOnly(initial));
 const [secs,setSecs]=useState<S[]>(seeded.secs); const [photos,setPhotos]=useState<P[]>(seeded.photos);
 const [light,setLight]=useState<{list:P[];idx:number;origin:"chapter"|"selected";chapterId?:string}|null>(null);
 const [viewMode,setViewMode]=useState<"stream"|"grid">("stream");
 const [canPrev,setCanPrev]=useState(false); const [canNext,setCanNext]=useState(true);
 const filmRef=useRef<HTMLDivElement>(null);
 const galleryFilmRef=useRef<HTMLDivElement>(null);
 const progressRef=useRef<HTMLDivElement>(null);
 const streamProgressRef=useRef<HTMLDivElement>(null);
 const streamApiRef=useRef<{goTo:(x:number)=>void;goBy:(d:number)=>void}|null>(null);
 const snapTimer=useRef(0); const snapping=useRef(false);
 const [galleryIdx,setGalleryIdx]=useState(0);
 const galleryIdxRef=useRef(0);
 const sdRef=useRef(0); const routeReady=useRef(false);
 const secsRef=useRef<S[]>([]); const photosRef=useRef<P[]>([]);
 const lightRef=useRef<typeof light>(null); const viewRef=useRef(viewMode);
 useEffect(()=>{secsRef.current=secs},[secs]);
 useEffect(()=>{photosRef.current=photos},[photos]);
 useEffect(()=>{lightRef.current=light},[light]);
 useEffect(()=>{viewRef.current=viewMode},[viewMode]);
 useEffect(()=>{galleryIdxRef.current=galleryIdx},[galleryIdx]);
 const [loaded,setLoaded]=useState(seeded.secs.length>0); const [loadError,setLoadError]=useState(false);
 const [previewId,setPreviewId]=useState<string|null>(null);
 const [hoverId,setHoverId]=useState<string|null>(null);
 const [chaptersOpen,setChaptersOpen]=useState(false);
 const [chapterPreviewId,setChapterPreviewId]=useState<string|null>(null);
 const lastPointer=useRef("mouse");
 const [active,setActive]=useState(0);
 const [openId,setOpenId]=useState<string|null>(null);
 const [phase,setPhase]=useState<"ring"|"zoom"|"gallery"|"closing">("ring");
 const [time,setTime]=useState("");
 const showcaseRef=useRef<HTMLElement>(null);
 const timers=useRef<number[]>([]);
 const segRef=useRef(0); const activeRef=useRef(0);
 const stageImgs=useRef<(HTMLImageElement|null)[]>([]);
 const streamRef=useRef<HTMLDivElement>(null);
 // Hover cover: two stacked layers crossfading. Hover never touches the
 // scroll-driven stage (that double transition + transform jump + delayed
 // snap-back was the "weird" hover), it only fades a transparent cover in.
 type CoverSlot={url:string;sec:S}|null;
 const [coverSlots,setCoverSlots]=useState<[CoverSlot,CoverSlot]>([null,null]);
 const [coverFront,setCoverFront]=useState(0);
 const coverSeq=useRef(0); const enterTimer=useRef(0);
 const cursorCardRef=useRef<HTMLDivElement>(null);
 const cursorPos=useRef({x:0,y:0,tx:0,ty:0,raf:0,seen:false});
 const previewScrollY=useRef(0); const previewRef=useRef<string|null>(null);
 useEffect(()=>{previewRef.current=previewId},[previewId]);
 const openRef=useRef<string|null>(null);
 useEffect(()=>{openRef.current=openId},[openId]);
 const applySeg=(v:number)=>{segRef.current=v;const img=stageImgs.current[activeRef.current];
   const zoom=Math.min(2.5,Math.max(1,secsRef.current[activeRef.current]?.coverZoom??1));
   if(img)img.style.transform=`scale(${(1.14-v*.08)*zoom}) translateY(${(v-.5)*-2.5}%)`};
 const load=useCallback(()=>{setLoadError(false);
   fetch("/api/content").then(r=>{if(!r.ok)throw new Error(String(r.status));return r.json()})
   .then(d=>{const all:S[]=d.sections||[];const ids=new Set(all.map(s=>s.id));
     // Defense in depth: the public API already excludes the private
     // unassigned pool and hidden photos; never render them here either
     // (home, gallery and modal all read from this list).
     const pub=(d.photos||[]).filter((p:P)=>!p.hidden&&!!p.sectionId&&ids.has(p.sectionId));
     // A chapter with no public photos yet (e.g. Animals, Dec 27 2026)
     // stays out of the public site — no blank stage or empty gallery —
     // and appears on its own once photos are moved into it. Data is
     // untouched; admin still sees every section.
     setSecs(all.filter(s=>pub.some((p:P)=>p.sectionId===s.id)));
     setPhotos(pub);
     setLoaded(true)})
   .catch(()=>setLoadError(true))},[]);
 // SSR initial content: no /api/content waterfall on first paint.
 useEffect(()=>{if(!seeded.secs.length)load()},[load,seeded.secs.length]);
 useEffect(()=>{const f=()=>setTime(new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}));f();const t=setInterval(f,30000);return ()=>clearInterval(t)},[]);
 const bySec=useCallback((id:string)=>photos.filter(p=>p.sectionId===id),[photos]);
 const coverUrl=useCallback((id:string|null)=>{
   const c=id?bySec(id)[0]:null;return c?sized(c.url,1200):null},[bySec]);
 const pushRoute=useCallback((hash:string)=>{
   if(location.hash===hash)return;
   sdRef.current+=1;history.pushState({sd:sdRef.current},"",hash)},[]);
 const replaceRoute=useCallback((hash:string)=>{
   history.replaceState({sd:sdRef.current},"",hash)},[]);
 // Swap the back layer only once the new cover has decoded, so a chapter
 // change is a clean crossfade with no blank/flicker frame in between.
 useEffect(()=>{const url=coverUrl(hoverId);if(!url)return;
   const sec=secsRef.current.find(x=>x.id===hoverId);if(!sec)return;
   if(coverSlots[coverFront]?.url===url&&coverSlots[coverFront]?.sec===sec)return;
   const seq=++coverSeq.current;const im=new Image();im.src=url;
   const flip=()=>{if(coverSeq.current!==seq)return;
     setCoverSlots(s=>{const n:[CoverSlot,CoverSlot]=[...s];
       n[1-coverFront]={url,sec};return n});
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
       if(coverSeq.current===seq)setCoverFront(1-coverFront)}))};
   if(im.decode)im.decode().then(flip).catch(flip);else{im.onload=flip;im.onerror=flip}
   // eslint-disable-next-line react-hooks/exhaustive-deps
 },[hoverId,coverUrl]);
 // No idle preload of every cover (~1.5MB competing with on-screen
 // photos); hover loads its own cover on demand.
 // Small hover-intent delay: sweeping down the title list doesn't strobe
 // through every chapter; settling on a title fades its cover in.
 const hoverEnter=(id:string)=>{clearTimeout(enterTimer.current);
   if(reduced()){setHoverId(id);return}
   enterTimer.current=window.setTimeout(()=>setHoverId(id),70)};
 const hoverLeave=(id:string)=>{clearTimeout(enterTimer.current);
   setHoverId(h=>h===id?null:h)};
 // Cursor-following chapter preview card (Stanley Zhao-inspired
 // mechanism, her cream editorial styling): lerp toward pointer,
 // tilt from horizontal velocity, only while hovering a title.
 useEffect(()=>{if(!hoverId||reduced())return;
   const tick=()=>{const c=cursorPos.current,el=cursorCardRef.current;
     if(!el){c.raf=0;return}
     const px=c.x;c.x+=(c.tx-c.x)*.14;c.y+=(c.ty-c.y)*.14;
     const tilt=Math.max(-5,Math.min(5,(c.x-px)*.35));
     el.style.transform=`translate3d(${c.x}px,${c.y}px,0) rotate(${tilt}deg)`;
     c.raf=requestAnimationFrame(tick)};
   cursorPos.current.raf=requestAnimationFrame(tick);
   return ()=>cancelAnimationFrame(cursorPos.current.raf)},[hoverId]);
 const openSec=secs.find(s=>s.id===openId)||null;
 const openPhotos=useMemo(()=>openId?bySec(openId):[],[openId,bySec]);
 const clearTimers=()=>{timers.current.forEach(clearTimeout);timers.current=[]};
 const zoomIn=useCallback(()=>{clearTimers();if(reduced()){setPhase("gallery");return}
   setPhase(p=>p==="ring"?"zoom":p);timers.current.push(window.setTimeout(()=>setPhase("gallery"),950))},[]);
 const openCategory=useCallback((id:string)=>{clearTimers();clearTimeout(enterTimer.current);
   pushRoute(chapterHash(id,viewRef.current));
   setOpenId(id);setGalleryIdx(0);setPreviewId(null);setHoverId(null);
   if(reduced()){setPhase("gallery");return} setPhase("ring");
   timers.current.push(window.setTimeout(()=>{setPhase("zoom");
     timers.current.push(window.setTimeout(()=>setPhase("gallery"),950))},2400))},[pushRoute]);
 const closeCategoryNow=useCallback(()=>{clearTimers();if(reduced()){setOpenId(null);return}
   setPhase("closing");timers.current.push(window.setTimeout(()=>setOpenId(null),650))},[]);
 // UI close goes through history so Back/Forward stay in sync; a direct
 // deep-link entry (sd 0) closes in place instead of leaving the site.
 const closeCategory=useCallback(()=>{
   if(sdRef.current>0){history.back();return}
   replaceRoute(location.pathname);closeCategoryNow()},
  [replaceRoute,closeCategoryNow]);
 const goHome=useCallback(()=>{clearTimers();setChaptersOpen(false);
   setLight(null);setPreviewId(null);setHoverId(null);
   if(location.hash||location.search)pushRoute(location.pathname);
   setOpenId(null);setPhase("ring");
   requestAnimationFrame(()=>window.scrollTo({top:0,
     behavior:reduced()?"auto":"smooth"}))},[pushRoute]);
 const switchChapter=(id:string)=>{clearTimers();setChaptersOpen(false);setChapterPreviewId(null);setLight(null);
   // Replace, not push: switching chapters is one visit, so Close
   // (history.back) exits to home in one click instead of stepping
   // back through every chapter viewed.
   replaceRoute(chapterHash(id,viewMode));setOpenId(id);setGalleryIdx(0);setPhase("gallery")};
 const setView=(v:"stream"|"grid")=>{setViewMode(v);
   if(openId)replaceRoute(chapterHash(openId,v))};
 useEffect(()=>()=>clearTimers(),[]);
 useEffect(()=>{document.documentElement.style.overflow=(openId||light)?"hidden":"";
   return ()=>{document.documentElement.style.overflow=""}},[openId,light]);
 const lightHash=useCallback((l:{origin:"chapter"|"selected";chapterId?:string},pid:string)=>
   l.origin==="selected"?`#/selected/photo/${encodeURIComponent(pid)}`
   :`#/chapter/${encodeURIComponent(l.chapterId||"")}/photo/${encodeURIComponent(pid)}${viewRef.current==="grid"?"?view=grid":""}`,
  []);
 const openLight=useCallback((list:P[],p:P,origin:"chapter"|"selected"="chapter")=>{
   const chapterId=origin==="chapter"?(openRef.current||p.sectionId):undefined;
   pushRoute(lightHash({origin,chapterId},p.id));
   setLight({list,idx:Math.max(0,list.findIndex(x=>x.id===p.id)),origin,chapterId})},
  [pushRoute,lightHash]);
 const jumpLight=useCallback((idx:number)=>{const l=lightRef.current;if(!l||!l.list.length)return;
   const next={...l,idx:((idx%l.list.length)+l.list.length)%l.list.length};
   replaceRoute(lightHash(next,next.list[next.idx].id));setLight(next)},
  [replaceRoute,lightHash]);
 const stepLight=useCallback((d:number)=>{const l=lightRef.current;
   if(l)jumpLight(l.idx+d)},[jumpLight]);
 const closeLight=useCallback(()=>{
   if(sdRef.current>0){history.back();return}
   const l=lightRef.current;
   replaceRoute(l&&l.origin==="chapter"&&l.chapterId
     ?chapterHash(l.chapterId,viewRef.current):location.pathname);
   setLight(null)},[replaceRoute]);
 const lightPhoto=light?light.list[light.idx]:null;
 // Lightbox neighbours at the exact size the stage requests (1800),
 // two each way, decoded ahead so swiping lands on a ready photo.
 useEffect(()=>{if(!light||light.list.length<2)return;
   [-1,1].forEach(d=>{const n=light.list[(light.idx+d+light.list.length)%light.list.length];
     if(n)warmImage(sized(n.url,1200),srcSet(n.url,[800,1200,1800]),"100vw")});
   [-2,2].forEach(d=>{const n=light.list[(light.idx+d+light.list.length)%light.list.length];
     if(n)warmImage(sized(n.url,800))})},[light]);
 // Gallery stream/grid: warm prints ahead of the scroll direction
 // (next 5, previous 2) at stream size, plus their blur thumbs, so
 // side-to-side scrolling rarely waits on the network.
 useEffect(()=>{if(phase!=="gallery"||!openId)return;
   const list=photosRef.current.filter(x=>x.sectionId===openId);
   for(let d=-1;d<=3;d++){const p=list[galleryIdx+d];if(!p)continue;
     if(viewMode==="grid")
       warmImage(sized(p.url,480),srcSet(p.url,[320,480,640]),"(max-width:640px) 44vw, 320px");
     else warmImage(sized(p.url,640),srcSet(p.url,[400,640,800]),"(max-width:640px) 80vw, 520px")}
 },[phase,openId,galleryIdx,viewMode]);
 // Touch: tapping the active (on-screen) title opens it straight away;
 // tapping another title previews it first, second tap opens. Scrolling
 // never triggers a click, so no accidental opens mid-scroll.
 // Mouse/keyboard click opens immediately, as before.
 const onCatClick=(sec:S,si:number)=>{
   if(lastPointer.current==="touch"||lastPointer.current==="pen"){
     if(si!==active&&previewId!==sec.id){previewScrollY.current=scrollY;
       setPreviewId(sec.id);setHoverId(sec.id);return}}
   openCategory(sec.id)};
 const applyRoute=useCallback((hash:string,initial=false)=>{
   const route=parseRoute(hash);clearTimers();setChaptersOpen(false);
   const allSecs=secsRef.current,allPhotos=photosRef.current;
   if(route.kind==="chapter"&&route.chapterId&&allSecs.some(x=>x.id===route.chapterId)){
     const list=allPhotos.filter(x=>x.sectionId===route.chapterId);
     setOpenId(route.chapterId);setPhase("gallery");setViewMode(route.view||"stream");
     const idx=route.photoId?list.findIndex(x=>x.id===route.photoId):-1;
     setLight(idx>=0?{list,idx,origin:"chapter",chapterId:route.chapterId}:null);
     return}
   if(route.kind==="selected"&&route.photoId){
     const photo=allPhotos.find(x=>x.id===route.photoId);
     if(photo){
       const favs=allPhotos.filter(x=>x.favorite);
       let list=favs.length?favs.slice(0,12)
         :allSecs.map(sec=>allPhotos.find(x=>x.sectionId===sec.id)).filter(Boolean) as P[];
       if(!list.some(x=>x.id===photo.id))
         list=allPhotos.filter(x=>x.sectionId===photo.sectionId);
       setOpenId(null);setPhase("ring");
       setLight({list,idx:Math.max(0,list.findIndex(x=>x.id===photo.id)),origin:"selected"});
       return}}
   setLight(null);
   if(openRef.current&&!initial)closeCategoryNow();else setOpenId(null);
   const anchor=hash.replace("#","");
   if(["work","about"].includes(anchor))
     setTimeout(()=>scrollTo(anchor),initial?350:60);
 },[closeCategoryNow]);
 useEffect(()=>{ // seed history depth so UI-close knows if Back stays on-site
   const sd=(history.state as any)?.sd;
   if(typeof sd==="number")sdRef.current=sd;
   else history.replaceState({sd:0},"",location.href)},[]);
 useEffect(()=>{const onPop=(e:PopStateEvent)=>{
     sdRef.current=typeof (e.state as any)?.sd==="number"?(e.state as any).sd:0;
     if(routeReady.current)applyRoute(location.hash)};
   addEventListener("popstate",onPop);return ()=>removeEventListener("popstate",onPop)},
  [applyRoute]);
 useEffect(()=>{if(!loaded||routeReady.current)return;routeReady.current=true;
   applyRoute(location.hash,true)},[loaded,applyRoute]);
 /* Center-focus paint: transform/opacity/filter only, visible prints
    only. Focused photo grows + saturates, neighbours recede, image
    parallaxes inside its frame, caption fades with focus. */
 const paintStreamFocus=useCallback(()=>{const el=streamRef.current;if(!el)return;
   if(streamProgressRef.current){const max=el.scrollWidth-el.clientWidth;
     streamProgressRef.current.style.transform=
       `scaleX(${max>0?Math.min(1,Math.max(0,el.scrollLeft/max)):0})`}
   if(reduced())return;
   const mid=el.scrollLeft+el.clientWidth/2;
   el.querySelectorAll<HTMLElement>("[data-gallery-idx]").forEach(node=>{
     const c=node.offsetLeft+node.offsetWidth/2;
     const d=(c-mid)/Math.max(1,el.clientWidth);
     if(Math.abs(d)>1.15){node.style.opacity="";return}
     const f=Math.max(0,1-Math.abs(d)*1.55);const e=f*f*(3-2*f);
     node.style.transform=`scale(${1-STREAM.focusScale+STREAM.focusScale*e})`;
     node.style.opacity=String(1-STREAM.dim+STREAM.dim*e);
     const img=node.querySelector<HTMLElement>(".mat img.blur-main");
     if(img)img.style.transform=
       `translateX(${(-d*STREAM.parallax).toFixed(1)}px) scale(1.09)`;
     const mat=node.querySelector<HTMLElement>(".mat");
     if(mat)mat.style.filter=`saturate(${(1-STREAM.desat+STREAM.desat*e).toFixed(3)})`;
     const cap=node.querySelector<HTMLElement>(".cap");
     if(cap)cap.style.opacity=String(.18+.82*e)})},[]);
 const syncStreamArrows=useCallback(()=>{const el=streamRef.current;if(!el)return;
   paintStreamFocus();
   setCanPrev(el.scrollLeft>8);
   setCanNext(el.scrollLeft<el.scrollWidth-el.clientWidth-8);
   // Filmstrip active thumb follows whichever print is nearest centre.
   const prints=el.querySelectorAll<HTMLElement>("[data-gallery-idx]");
   if(prints.length){const mid=el.scrollLeft+el.clientWidth/2;let best=0,bd=Infinity;
     prints.forEach((node,i)=>{const c=node.offsetLeft+node.offsetWidth/2;
       const d=Math.abs(c-mid);if(d<bd){bd=d;best=i}});
     if(best!==galleryIdxRef.current)setGalleryIdx(best)}},[paintStreamFocus]);
 const jumpGallery=useCallback((idx:number)=>{
   const list=photosRef.current.filter(x=>x.sectionId===openRef.current);
   if(!list.length)return;
   const next=Math.min(list.length-1,Math.max(0,idx));
   setGalleryIdx(next);
   const el=streamRef.current;
   const node=el?.querySelector<HTMLElement>(`[data-gallery-idx="${next}"]`);
   if(el&&node&&streamApiRef.current&&viewRef.current==="stream"){
     streamApiRef.current.goTo(
       node.offsetLeft+node.offsetWidth/2-el.clientWidth/2)}
   else document.querySelector<HTMLElement>(`[data-gallery-idx="${next}"]`)
     ?.scrollIntoView({behavior:reduced()?"auto":"smooth",
       block:"nearest",inline:"center"});
   setTimeout(syncStreamArrows,700)},[syncStreamArrows]);
 const scrollStream=useCallback((d:number)=>{
   jumpGallery(galleryIdxRef.current+d)},[jumpGallery]);
 useEffect(()=>{if(phase==="gallery"&&viewMode==="stream")
   requestAnimationFrame(syncStreamArrows)},[phase,viewMode,openId,syncStreamArrows]);
 // Filmstrip keeps the current thumbnail in view.
 const centerThumb=useCallback((bar:HTMLDivElement|null)=>{
   const on=bar?.querySelector<HTMLElement>(".film-thumb.on");if(!bar||!on)return;
   bar.scrollTo({left:on.offsetLeft-(bar.clientWidth-on.offsetWidth)/2,
     behavior:reduced()?"auto":"smooth"})},[]);
 useEffect(()=>{if(light)centerThumb(filmRef.current)},[light,centerThumb]);
 useEffect(()=>{centerThumb(galleryFilmRef.current)},
  [galleryIdx,openId,phase,centerThumb]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){if(light)closeLight();else if(chaptersOpen)setChaptersOpen(false);else if(openId)closeCategory()}
   if(light&&e.key==="ArrowLeft")stepLight(-1);
   if(light&&e.key==="ArrowRight")stepLight(1);
   if(light&&e.key==="Home")jumpLight(0);
   if(light&&e.key==="End")jumpLight(light.list.length-1);
   if(!light&&!chaptersOpen&&openId&&phase==="gallery"){
     if(e.key==="ArrowLeft"){e.preventDefault();jumpGallery(galleryIdxRef.current-1)}
     if(e.key==="ArrowRight"){e.preventDefault();jumpGallery(galleryIdxRef.current+1)}
     if(e.key==="Home")jumpGallery(0);
     if(e.key==="End")jumpGallery(Number.MAX_SAFE_INTEGER)}
   if(openId&&phase==="ring"&&(e.key==="Enter"||e.key===" ")){e.preventDefault();zoomIn()}};
  addEventListener("keydown",key);return ()=>removeEventListener("keydown",key)},
  [light,openId,phase,closeCategory,closeLight,zoomIn,stepLight,jumpLight,jumpGallery,chaptersOpen,viewMode]);
 useEffect(()=>{if(reduced())return;gsap.registerPlugin(ScrollTrigger);
  const lenis=new Lenis({lerp:.11,smoothWheel:true,wheelMultiplier:1,touchMultiplier:1.4});lenis.on("scroll",ScrollTrigger.update);
  const raf=(t:number)=>lenis.raf(t*1000);gsap.ticker.add(raf);gsap.ticker.lagSmoothing(0);
  const ctx=gsap.context(()=>{gsap.utils.toArray<HTMLElement>(".reveal").forEach(el=>{
    gsap.from(el,{y:60,opacity:0,duration:1.1,ease:"power3.out",
      scrollTrigger:{trigger:el,start:"top 88%",once:true}})})});
  return ()=>{ctx.revert();gsap.ticker.remove(raf);lenis.destroy()}},[secs.length]);
 useEffect(()=>{if(!secs.length)return;let raf=0;
  const onScroll=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
    const el=showcaseRef.current;if(!el)return;const r=el.getBoundingClientRect();
    const total=el.offsetHeight-innerHeight;if(total<=0)return;
    const prog=Math.min(1,Math.max(0,-r.top/total));const exact=prog*secs.length;
    const idx=Math.min(secs.length-1,Math.floor(exact));
    if(idx!==activeRef.current){activeRef.current=idx;setActive(idx)}
    applySeg(exact-idx);
    if(progressRef.current)
      progressRef.current.style.transform=`scaleX(${prog})`;
    /* One chapter at a time: when scrolling settles inside the showcase,
       ease to the nearest chapter's resting point. Proximity only — a
       deliberate scroll past either end is never pulled back, and the
       snap stands down while a chapter/lightbox is open or motion is
       reduced. */
    clearTimeout(snapTimer.current);
    if(!reduced()&&!openRef.current&&!lightRef.current&&!snapping.current
       &&r.top<=0&&r.bottom>=innerHeight){
      snapTimer.current=window.setTimeout(()=>{
        const el2=showcaseRef.current;if(!el2||openRef.current)return;
        const total2=el2.offsetHeight-innerHeight;if(total2<=0)return;
        const step=total2/secs.length;
        const rel=scrollY-el2.offsetTop;
        const near=Math.min(secs.length-1,Math.max(0,Math.round(rel/step-.5)));
        const target=el2.offsetTop+(near+.5)*step;
        if(Math.abs(scrollY-target)>6&&Math.abs(scrollY-target)<step*.42){
          snapping.current=true;
          window.scrollTo({top:target,behavior:"smooth"});
          setTimeout(()=>{snapping.current=false},700)}
      },160)}
    // A touch preview stays put until the visitor actually scrolls away.
    if(previewRef.current&&Math.abs(scrollY-previewScrollY.current)>90){
      const p=previewRef.current;previewRef.current=null;setPreviewId(null);
      setHoverId(h=>h===p?null:h)}})};
  onScroll();addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onScroll);
  return ()=>{removeEventListener("scroll",onScroll);removeEventListener("resize",onScroll);cancelAnimationFrame(raf);clearTimeout(snapTimer.current)}},
  [secs.length]);

 // Gallery stream physics: one lerp engine for wheel, trackpad,
 // mouse drag (with release momentum), arrows and keyboard. Touch
 // keeps native scrolling (best inertia on phones); focus paint and
 // gentle center-snap still apply. rAF stops when settled.
 useEffect(()=>{if(phase!=="gallery"||viewMode!=="stream")return;
  const el=streamRef.current;if(!el)return;
  el.style.scrollSnapType="none";
  let target=el.scrollLeft,raf=0,mode:"idle"|"glide"|"drag"="idle";
  let startX=0,startTarget=0,lastX=0,lastT=0,vel=0,moved=0,captured=false;
  let snapTimer=0,wheelTimer=0;
  const max=()=>Math.max(0,el.scrollWidth-el.clientWidth);
  const clamp=(v:number)=>Math.max(0,Math.min(max(),v));
  const nearestCenter=(from=target)=>{const mid=from+el.clientWidth/2;
    let best:number|null=null,bd=Infinity;
    el.querySelectorAll<HTMLElement>("[data-gallery-idx]").forEach(node=>{
      const c=node.offsetLeft+node.offsetWidth/2;const d=Math.abs(c-mid);
      if(d<bd){bd=d;best=c-el.clientWidth/2}});
    return{pos:best===null?clamp(from):clamp(best),dist:bd}};
  // Every gesture settles with a photo dead-center, never half-cut.
  const maybeSnap=()=>{const{pos}=nearestCenter();
    if(Math.abs(pos-target)>1){target=pos;
      if(reduced()){el.scrollLeft=target;paintStreamFocus()}else start()}};
  const frame=()=>{raf=0;const k=mode==="drag"?STREAM.dragLerp:STREAM.lerp;
    const d=target-el.scrollLeft;
    if(Math.abs(d)<.35){el.scrollLeft=target;paintStreamFocus();
      if(mode==="glide"){mode="idle";
        clearTimeout(snapTimer);snapTimer=window.setTimeout(maybeSnap,40)}
      return}
    el.scrollLeft+=d*k;paintStreamFocus();
    raf=requestAnimationFrame(frame)};
  const start=()=>{if(!raf)raf=requestAnimationFrame(frame)};
  const goTo=(x:number)=>{target=clamp(x);
    if(reduced()){el.scrollLeft=target;paintStreamFocus();return}
    mode="glide";start()};
  const goBy=(d:number)=>goTo(target+d);
  streamApiRef.current={goTo,goBy};
  const wheel=(e:WheelEvent)=>{
    const unit=e.deltaMode===1?16:e.deltaMode===2?el.clientWidth:1;
    const raw=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*unit;
    if(!raw)return;
    if((target<=0&&raw<0)||(target>=max()-1&&raw>0))return;
    e.preventDefault();clearTimeout(snapTimer);
    goTo(target+raw*1.12);
    clearTimeout(wheelTimer);wheelTimer=window.setTimeout(maybeSnap,180)};
  // One pointer engine for touch, mouse and pen. touch-action:pan-y
  // (CSS) hands horizontal moves to us and vertical moves to the
  // browser; data-lenis-prevent keeps the page scroller out of it.
  // Capture only after a 7px horizontal threshold so taps still
  // open the lightbox and swipes never do.
  let startY=0,axis:""|"x"|"y"="";
  const down=(e:PointerEvent)=>{if(e.pointerType==="mouse"&&e.button!==0)return;
    if(mode!=="drag")target=el.scrollLeft;
    mode="drag";captured=false;moved=0;vel=0;axis="";
    startX=lastX=e.clientX;startY=e.clientY;
    lastT=performance.now();startTarget=target;
    clearTimeout(snapTimer);clearTimeout(wheelTimer)};
  const move=(e:PointerEvent)=>{if(mode!=="drag")return;
    const dx=e.clientX-startX,dy=e.clientY-startY;
    if(!axis&&Math.max(Math.abs(dx),Math.abs(dy))>10)
      axis=Math.abs(dx)>=Math.abs(dy)?"x":"y";
    if(axis==="y")return;
    moved=Math.max(moved,Math.abs(dx));
    if(moved<=7)return;
    if(!captured){captured=true;try{el.setPointerCapture(e.pointerId)}catch{}
      el.classList.add("dragging")}
    const now=performance.now(),dt=Math.max(1,now-lastT);
    vel=vel*.65+((lastX-e.clientX)/dt*16)*.35;lastX=e.clientX;lastT=now;
    target=clamp(startTarget-dx);
    if(reduced()){el.scrollLeft=target;paintStreamFocus()}else start()};
  const up=(e:PointerEvent)=>{if(mode!=="drag")return;
    el.classList.remove("dragging");
    if(captured){mode="glide";
      // Momentum, then settle on the nearest photo center.
      target=nearestCenter(clamp(target+vel*STREAM.momentum)).pos;
      if(reduced()){el.scrollLeft=target;paintStreamFocus();mode="idle"}
      else start()}
    else{mode="idle";target=el.scrollLeft}
    captured=false};
  const click=(e:MouseEvent)=>{if(moved>7){e.preventDefault();
    e.stopPropagation();moved=0}};
  const onScroll=()=>paintStreamFocus();
  const onResize=()=>{target=clamp(el.scrollLeft);paintStreamFocus()};
  el.addEventListener("wheel",wheel,{passive:false});
  el.addEventListener("pointerdown",down);el.addEventListener("pointermove",move);
  el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up);
  el.addEventListener("click",click,true);
  el.addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onResize);
  paintStreamFocus();
  return ()=>{cancelAnimationFrame(raf);clearTimeout(snapTimer);
    clearTimeout(wheelTimer);streamApiRef.current=null;
    el.classList.remove("dragging");
    el.removeEventListener("wheel",wheel);
    el.removeEventListener("pointerdown",down);
    el.removeEventListener("pointermove",move);
    el.removeEventListener("pointerup",up);
    el.removeEventListener("pointercancel",up);
    el.removeEventListener("click",click,true);
    el.removeEventListener("scroll",onScroll);
    removeEventListener("resize",onResize)}},
  [phase,openId,viewMode,paintStreamFocus]);
 const meta=(p:P)=>[p.location,p.date].filter(Boolean).join(" · ");
 const activeSec=secs[active];
 // Morph title follows the hovered/previewed chapter; the stage
 // background and the Selected panel below stay scroll-driven.
 const displaySec=secs.find(s=>s.id===hoverId)||activeSec;
 const scatter=secs.slice(0,6).map(s=>bySec(s.id)[1]||bySec(s.id)[0]).filter(Boolean) as P[];
 const ringPhotos=openPhotos.slice(0,12);
 // About portrait: "Fatherly Love" (now in People & Moments).
 const aboutPhoto=photos.find(x=>x.caption==="Fatherly Love")
   ||bySec("people-moments")[0]||photos[0]||null;
 const secTitle=(id:string)=>secs.find(x=>x.id===id)?.title||"";

 return <main aria-busy={!loaded}>
  {/* 1 — Corso: full-bleed photo, tiny top bar, serif category list right-of-center.
      Scrolling scrolls through category images; click a title to enter. */}
  <section ref={showcaseRef} className="showcase corso"
    style={{height:`${Math.max(secs.length||EXPECTED.length,1)*95+40}vh`}} aria-label="Photography categories">
    <div className="stage">
      {secs.map((s,si)=>{if(Math.abs(si-active)>1)return null;const hero=bySec(s.id)[0];return (
        <div key={s.id} className={`stage-bg${si===active?" on":""}`} aria-hidden={si!==active}>
          {hero&&<BlurImg imgRef={el=>{stageImgs.current[si]=el}}
            src={sized(hero.url,1200)} srcSet={srcSet(hero.url,[640,960,1280,1600])} sizes="100vw" thumb={thumbOf(hero.url)} alt="" loading={si===active?"eager":"lazy"}
            fetchPriority={si===active?"high":"low"}/>}
          <div className="corso-veil"/></div>)})}
      {!loaded&&<div className="stage-skeleton" aria-hidden="true"/>}
      <div aria-hidden="true" className={`hover-cover${hoverId?" on":""}`}>
        {coverSlots.map((slot,i)=>slot&&(
          <img key={i} src={slot.url} alt="" decoding="async"
            style={coverStyle(slot.sec)}
            className={i===coverFront?"front":""}/>))}
        <div className="hover-cover-veil"/></div>
      {loaded&&displaySec&&<button type="button" className="stage-tap" tabIndex={-1}
        aria-label={`Open ${displaySec.title} chapter`}
        onClick={()=>openCategory(displaySec.id)}/>}
      <div className="corso-top">
        <a className="corso-brand brand-home" href="/" aria-label="Sabrina Do, Photographer — home" onClick={e=>{e.preventDefault();goHome()}}>Sabrina Do <span>Photographer, New York</span></a>
        <nav className="corso-nav" aria-label="Primary">
          <button onClick={()=>scrollTo("work")}>Work</button>
          <button onClick={()=>scrollTo("about")}>About</button>
          <a href="/contact">Contact</a></nav>
        <span className="corso-social">
          <a href="https://www.instagram.com/sabrinaa.do" aria-label="Sabrina Do on Instagram"><IgIco/></a>
          <a href="/contact" aria-label="Contact Sabrina Do"><MailIco/></a></span>
      </div>
      <ul className="cat-list corso-list"
        onPointerMove={e=>{if(e.pointerType!=="mouse")return;
          const c=cursorPos.current;
          c.tx=e.clientX>innerWidth*.55?e.clientX-316:Math.min(e.clientX+34,innerWidth-316);
          c.ty=Math.max(16,Math.min(e.clientY-120,innerHeight-300));
          if(!c.seen){c.x=c.tx;c.y=c.ty;c.seen=true}}}>
        {!loaded?EXPECTED.map(([title],si)=>(
          <li key={title} className={si===0?"cat-skel on":"cat-skel"} aria-hidden="true">
            <span className="skel-bar"/><span>{title}</span></li>))
        :secs.map((s,si)=>(
          <li key={s.id}><button
            className={`cat${si===active?" on":""}${hoverId===s.id?" hovered":""}`}
            onPointerDown={e=>{lastPointer.current=e.pointerType||"mouse"}}
            onPointerEnter={e=>{if(e.pointerType==="mouse")hoverEnter(s.id)}}
            onPointerLeave={e=>{if(e.pointerType==="mouse")hoverLeave(s.id)}}
            onFocus={()=>{clearTimeout(enterTimer.current);setHoverId(s.id)}}
            onBlur={()=>setHoverId(h=>h===s.id?null:h)}
            onClick={()=>onCatClick(s,si)}
            aria-current={si===active?"true":undefined}
            aria-label={`${si===active||previewId===s.id?"Open":"Preview or open"} ${s.title}`}>
            <span className="cat-idx" aria-hidden="true">{String(si+1).padStart(2,"0")}</span>
            <span className="cat-name">{s.title}</span>
            <span className="cat-arrow" aria-hidden="true"><ArrowRight/></span>
            </button></li>))}
      </ul>
      {hoverId&&bySec(hoverId).length>0&&<div ref={cursorCardRef}
        className="cursor-card" aria-hidden="true">
        {bySec(hoverId).slice(0,2).map((ph,i)=>(
          <img key={ph.id} className={i===0?"cc-main":"cc-second"}
            src={sized(ph.url,600)} alt="" decoding="async"/>))}
        <span>{secTitle(hoverId)}</span>
      </div>}
      {(!loaded&&loadError||loaded&&secs.length===0)&&<button className="load-retry" onClick={load}>
        Couldn’t load photos — tap to retry</button>}
      {loaded&&displaySec&&<div className="morph-title" aria-hidden="true">
        <span key={displaySec.id} className="morph-word">{displaySec.title}</span>
      </div>}
      <div className={`corso-count${loaded?" sr-status":""}`} role="status">{!loaded?(loadError?"Photos didn’t load":
        "Loading photos")
        :displaySec?displaySec.title:"No chapters yet"}</div>
      <div className="chapter-progress" aria-hidden="true">
        <div ref={progressRef} className="chapter-progress-fill"/></div>
    </div>
  </section>

  {/* 2 — Theo Nolan: white, tiny meta top bar, intro left, scattered tilted images */}
  <section className="theo" id="work">
    <div className="theo-top">
      <a className="brand-home" href="/" aria-label="Sabrina Do, Photographer — home" onClick={e=>{e.preventDefault();goHome()}}><b>Sabrina Do</b><br/><i>Photographer</i></a>
      <span>New York, NY<br/><i>Your time&nbsp; {time}</i></span>
      <nav className="theo-nav" aria-label="Sections">
        <button onClick={()=>scrollTo("work")}>Work</button>
        <button onClick={()=>scrollTo("about")}>About</button>
        <a href="/contact">Contact</a></nav>
      <span className="theo-social">
        <a href="https://www.instagram.com/sabrinaa.do" aria-label="Sabrina Do on Instagram"><IgIco/></a>
        <a href="/contact" aria-label="Contact Sabrina Do"><MailIco/></a></span>
    </div>
    <div className="theo-body">
      {loaded&&secs.length>0
        ?<><ChapterRing items={secs.map(sec=>({sec,
            photo:bySec(sec.id)[0],count:bySec(sec.id).length}))
            .filter(x=>x.photo)} onOpen={openCategory}/>
          <p className="ring-hint">drag to spin · tap a chapter to open</p></>
        :<div className="chapter-ring ring-loading" aria-hidden="true"/>}
    </div>
  </section>

  <section className="about-editorial" id="about">
    <div className="about-grid reveal">
      <div className="about-copy">
        <h2 className="about-label">About</h2>
        <p className="about-intro">I&rsquo;m Sabrina, a photographer based in
          New York. I grew up in Southern California and went to MIT. By
          day I&rsquo;m a software engineer; the rest of the time
          I&rsquo;m chasing good light.</p>
        <p className="about-links"><a href="/contact">Contact</a>
          <a href="https://www.instagram.com/sabrinaa.do">@sabrinaa.do</a></p>
      </div>
      {aboutPhoto&&<figure className="about-portrait">
        <button onClick={()=>openCategory(aboutPhoto.sectionId)}
          aria-label={`Open the ${secTitle(aboutPhoto.sectionId)} chapter`}>
          <BlurImg src={sized(aboutPhoto.url,900)} srcSet={srcSet(aboutPhoto.url,[480,720,960,1200])} sizes="(max-width:640px) 92vw, 520px"
            thumb={thumbOf(aboutPhoto.url)}
            alt={`${aboutPhoto.caption} — photograph by Sabrina Do`}
            loading="lazy"/>
        </button>
        <figcaption>{aboutPhoto.caption} — {secTitle(aboutPhoto.sectionId)}</figcaption>
      </figure>}
    </div>
  </section>


  <footer className="site-foot">
    <span>© {new Date().getFullYear()} Sabrina Do Photography</span>
    <a href="https://www.instagram.com/sabrinaa.do"><IgIco/> Instagram</a>
    <a href="mailto:sabpdo@gmail.com"><MailIco/> Email</a>
    <a href="/contact">Contact</a>
    <a className="foot-admin" href="/admin">admin</a>
  </footer>

  {/* Click category → rotating ring → zoom → gallery */}
  {openSec&&<div className={`cat-overlay phase-${phase}`} role="dialog" aria-modal="true" aria-label={openSec.title}>
    <div className="theo-top overlay-top">
      <a className="brand-home" href="/" aria-label="Sabrina Do, Photographer — home" onClick={e=>{e.preventDefault();goHome()}}><b>Sabrina Do</b><br/><i>Photographer</i></a>
      <span>New York, NY<br/><i>Your time&nbsp; {time}</i></span>
      <span className="overlay-actions">
        <button className="chapters-btn" onClick={()=>setChaptersOpen(true)}>
          See other chapters</button>
        <button className="cat-close" onClick={closeCategory} aria-label="Close chapter">
          <span>Close</span><CloseIco/></button></span>
      <span className="theo-social">
        <a href="https://www.instagram.com/sabrinaa.do" aria-label="Sabrina Do on Instagram"><IgIco/></a>
        <a href="/contact" aria-label="Contact Sabrina Do"><MailIco/></a></span>
    </div>
    {(phase==="ring"||phase==="zoom"||phase==="closing")&&
    <div className="ring-wrap" onClick={phase==="ring"?zoomIn:undefined}>
      <div className="ring-guide" aria-hidden="true"/>
      <div className="ring">
        {ringPhotos.map((p,i)=>{const a=(360/Math.max(ringPhotos.length,1))*i;return (
          <span key={p.id} className="ring-print"
            style={{transform:`rotate(${a}deg) translateY(calc(var(--ring-r) * -1)) rotate(${i%2?3:-3}deg) scale(${i%2?.94:1})`,
              opacity:i%2?.92:1,animationDelay:`${i*70}ms`}}>
            <img src={sized(p.url,400)} alt={p.caption} decoding="async"/></span>)})}
      </div>
      <div className="ring-center">
        <p className="eyebrow">Chapter</p>
        <h2>{openSec.title}</h2>
      </div>
    </div>}
    {phase==="gallery"&&<div className={`cat-gallery view-${viewMode}`}>
      <div className="gallery-head">
        <div className="gallery-title-wrap"><p className="eyebrow gallery-eyebrow">Chapter</p><h2 className="gallery-huge">{openSec.title}</h2></div>
        <div className="gallery-controls">
          <span className="segmented view-toggle" role="radiogroup" aria-label="Gallery layout">
            <button role="radio" aria-checked={viewMode==="stream"}
              className={`seg-btn${viewMode==="stream"?" on":""}`}
              onClick={()=>setView("stream")}>Stream</button>
            <button role="radio" aria-checked={viewMode==="grid"}
              className={`seg-btn${viewMode==="grid"?" on":""}`}
              onClick={()=>setView("grid")}>Grid</button>
          </span>
          {viewMode==="stream"&&openPhotos.length>1&&<span className="gallery-arrows">
            <button aria-label="Scroll photographs back" disabled={!canPrev}
              onClick={()=>scrollStream(-1)}><ChevLeft/></button>
            <button aria-label="Scroll photographs forward" disabled={!canNext}
              onClick={()=>scrollStream(1)}><ChevRight/></button>
          </span>}
        </div>
      </div>
      {openPhotos.length===0&&<p className="gallery-empty">No photos in this chapter yet.</p>}
      {viewMode==="stream"
      ?<div className="stream-wrap">
        <div className="stream" ref={streamRef} data-lenis-prevent onScroll={syncStreamArrows}>
          {openPhotos.map((p,i)=>(
          <button key={p.id} data-gallery-idx={i}
            className={`print pop-in${i===galleryIdx?" gallery-on":""}`}
            style={{animationDelay:`${Math.min(i,10)*.07}s`}}
            aria-label={`Enlarge photo: ${p.caption||openSec.title}`}
            onClick={()=>{setGalleryIdx(i);openLight(openPhotos,p)}}>
            <span className="mat"><BlurImg src={sized(p.url,640)} srcSet={srcSet(p.url,[400,640,800])} sizes="(max-width:640px) 80vw, 520px" thumb={thumbOf(p.url)} alt={p.caption} loading={i<2?"eager":"lazy"} fetchPriority={i===0?"high":i<2?"auto":"low"} draggable={false}/></span>
            <span className="cap"><span>{p.caption}</span>{meta(p)&&<span className="where">{meta(p)}</span>}</span>
          </button>))}</div></div>
      :<div className="cat-grid-scroll" data-lenis-prevent><div className="cat-grid">
          {openPhotos.map((p,i)=>(
          <button key={p.id} data-gallery-idx={i}
            className={`print grid-print pop-in${i===galleryIdx?" gallery-on":""}`}
            style={{animationDelay:`${Math.min(i,10)*.05}s`}}
            aria-label={`Enlarge photo: ${p.caption||openSec.title}`}
            onClick={()=>{setGalleryIdx(i);openLight(openPhotos,p)}}>
            <span className="mat"><BlurImg src={sized(p.url,480)} srcSet={srcSet(p.url,[320,480,640])} sizes="(max-width:640px) 44vw, 320px" thumb={thumbOf(p.url)} alt={p.caption} loading={i<4?"eager":"lazy"} fetchPriority={i===0?"high":i<4?"auto":"low"} draggable={false}/></span>
            <span className="cap"><span>{p.caption}</span>{meta(p)&&<span className="where">{meta(p)}</span>}</span>
          </button>))}</div>
        <div className="stream-progress" aria-hidden="true">
          <div ref={streamProgressRef} className="stream-progress-fill"/></div>
        </div>}
      {openPhotos.length>1&&<div className="gallery-filmbar">
        <p key={openPhotos[Math.min(galleryIdx,openPhotos.length-1)]?.id}
          className="gallery-film-caption" aria-live="polite">
          <span className="film-cap-title">
            {openPhotos[Math.min(galleryIdx,openPhotos.length-1)]?.caption}</span>
          {meta(openPhotos[Math.min(galleryIdx,openPhotos.length-1)])&&
            <span className="film-cap-meta">
              {meta(openPhotos[Math.min(galleryIdx,openPhotos.length-1)])}</span>}
        </p>
        <div className="filmstrip gallery-filmstrip" ref={galleryFilmRef}
          data-lenis-prevent role="listbox" aria-label="Chapter photographs">
          {openPhotos.map((ph,i)=>(
            <button key={ph.id} role="option" aria-selected={i===galleryIdx}
              className={`film-thumb${i===galleryIdx?" on":""}`}
              aria-label={`Go to ${ph.caption||"untitled photograph"}`}
              onClick={()=>jumpGallery(i)}>
              <img src={sized(ph.url,160)} alt="" loading="lazy" decoding="async" draggable={false}/>
            </button>))}
        </div>
      </div>}
    </div>}
  </div>}

  {chaptersOpen&&<div className="chapters-modal" role="dialog" aria-modal="true"
    aria-label="See other chapters" onClick={()=>setChaptersOpen(false)}>
    <button className="lb-close" autoFocus aria-label="Close chapters"
      onClick={e=>{e.stopPropagation();setChaptersOpen(false)}}><CloseIco/> Close</button>
    <div className="chapters-panel" data-lenis-prevent onClick={e=>e.stopPropagation()}
      onKeyDown={e=>{if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
        const items=[...e.currentTarget.querySelectorAll<HTMLElement>(".chapter-link")];
        const i=items.indexOf(document.activeElement as HTMLElement);
        if(i<0)return;e.preventDefault();
        items[(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length]?.focus()}}>
      <p className="eyebrow">Chapters</p>
      <ul>{secs.map(sec=>{const cover=bySec(sec.id)[0];return (
        <li key={sec.id}><button className={`chapter-link${sec.id===openId?" on":""}${chapterPreviewId===sec.id?" previewed":""}`}
          onPointerDown={()=>setChapterPreviewId(sec.id)}
          onPointerEnter={e=>{if(e.pointerType==="mouse")setChapterPreviewId(sec.id)}}
          onPointerLeave={e=>{if(e.pointerType==="mouse")setChapterPreviewId(null)}}
          onFocus={()=>setChapterPreviewId(sec.id)}
          onBlur={()=>setChapterPreviewId(null)}
          onClick={()=>switchChapter(sec.id)} aria-current={sec.id===openId?"true":undefined}
          aria-label={`${sec.title}${sec.id===openId?", currently viewing":""}`}>
          {cover&&<span className="chapter-fill" aria-hidden="true">
            <img style={coverStyle(sec)} src={sized(cover.url,720)} alt="" loading="lazy" decoding="async"/></span>}
          {cover?<img className="chapter-thumb" style={coverStyle(sec)} src={sized(cover.url,200)} alt="" loading="lazy" decoding="async"/>
            :<span className="chapter-thumb chapter-thumb-empty" aria-hidden="true"/>}
          <span className="chapter-name">{sec.title}</span>
          {sec.id===openId&&<span className="viewing-pill">Viewing</span>}
        </button></li>)})}</ul>
      <button className="chapters-home" onClick={()=>{setChaptersOpen(false);closeCategory()}}>
        <ArrowLeft/> Back to home</button>
    </div>
  </div>}

  {light&&lightPhoto&&<div className="lightbox" role="dialog" aria-modal="true"
    aria-label={lightPhoto.caption||"Photograph"}
    onClick={closeLight}>
    <button className="lb-close" autoFocus
      onClick={e=>{e.stopPropagation();closeLight()}}
      aria-label="Close photo viewer"><CloseIco/> Close</button>
    {light.list.length>1&&<>
      <button className="lb-nav lb-prev" aria-label="Previous photo"
        onClick={e=>{e.stopPropagation();stepLight(-1)}}><ChevLeft/></button>
      <button className="lb-nav lb-next" aria-label="Next photo"
        onClick={e=>{e.stopPropagation();stepLight(1)}}><ChevRight/></button></>}
    {/* Keys must differ between siblings: sharing lightPhoto.id here made
        React keep every previous photo's stage in the DOM, stacking
        photos + zoom pills on each swipe (Dec 27, 2026 bug). */}
    <ZoomStage key={`stage-${lightPhoto.id}`} src={sized(lightPhoto.url,1200)} srcSet={srcSet(lightPhoto.url,[800,1200,1800])} sizes="100vw"
      thumb={sized(lightPhoto.url,200)}
      alt={lightPhoto.caption} onSwipe={stepLight}/>
    <div className="lb-meta" key={`meta-${lightPhoto.id}`} onClick={e=>e.stopPropagation()}>
      <div className="lb-caption-wrap">
        {lightPhoto.caption&&<p className="lb-caption">{lightPhoto.caption}</p>}
        {(()=>{const bits=[secTitle(lightPhoto.sectionId),
            lightPhoto.location&&lightPhoto.location!==secTitle(lightPhoto.sectionId)
              ?lightPhoto.location:"",
            lightPhoto.date,lightPhoto.camera,lightPhoto.exif]
            .filter(Boolean);
          return bits.length
            ?<p className="lb-exif">{bits.join("  ·  ")}</p>:null})()}
        <span className="lb-hint">Swipe or use arrow keys · pinch, scroll, or double-tap to zoom</span>
      </div>
    </div>
    {light.list.length>1&&<div className="filmstrip" ref={filmRef} data-lenis-prevent
      onClick={e=>e.stopPropagation()} role="listbox" aria-label="Photographs">
      {light.list.map((ph,i)=>(
        <button key={ph.id} role="option" aria-selected={i===light.idx}
          className={`film-thumb${i===light.idx?" on":""}`}
          aria-label={ph.caption||"Untitled photograph"}
          onClick={()=>jumpLight(i)}>
          <img src={sized(ph.url,160)} alt="" loading="lazy" decoding="async" draggable={false}/>
        </button>))}
    </div>}
  </div>}
 </main>;
}

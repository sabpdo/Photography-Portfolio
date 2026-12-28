"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "./book.css";
/* Photo book / gallery wall (Dec 28, 2026 anti-template redesign).
   Cover plate full-screen with no headline, spinning ring as contents,
   chapter spreads at varied sizes on a ground tinted by the current
   photo. Near-black/white, tiny captions, no accent, no small-caps
   labels, numbering, hairlines, identical cards, or fade-ins.
   Kept: SSR initial content + server cache, responsive sizes, the
   spinning ring, deep links, lightbox zoom. Admin untouched. */
type P={id:string;sectionId:string;url:string;caption:string;location:string;date:string;favorite?:boolean;hidden?:boolean;camera?:string;exif?:string};
type S={id:string;title:string;subtitle:string;coverX?:number;coverY?:number;coverZoom?:number};
const sized=(u:string,w:number)=>u.includes("static.wixstatic.com")
 ?u.replace(/w_\d+,h_\d+/g,`w_${w},h_${w}`).replace(/q_\d+/g,"q_82"):u;
// Responsive variants: phones download a phone-sized photo, not the
// desktop one (hero was 1600px/~420KB on a 390px screen, Dec 28 2026).
const srcSet=(u:string,ws:number[])=>u.includes("static.wixstatic.com")
 ?ws.map(w=>`${sized(u,w)} ${w}w`).join(", "):undefined;
const reduced=()=>typeof window!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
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
/* One header everywhere (home, chapter, contact): name left, nav
   grouped right, same type and spacing. Chapter adds its actions to
   the same nav group. */
function SiteHeader({dark,onHome,onAbout,actions}:
 {dark?:boolean;onHome:()=>void;onAbout?:()=>void;actions?:React.ReactNode}){
 return <div className={`bk-top${dark?" bk-top-dark":""}`}>
  <a className="bk-name" href="/" aria-label="Sabrina Do — home"
    onClick={e=>{e.preventDefault();onHome()}}>Sabrina Do</a>
  <nav aria-label="Primary">
   {actions}
   {onAbout&&<button className="bk-nav-extra" onClick={onAbout}>About</button>}
   <a className="bk-nav-extra" href="/contact">Contact</a>
   <a className="bk-nav-ico" href="https://www.instagram.com/sabrinaa.do"
     aria-label="Sabrina Do on Instagram"><IgIco/></a>
   <a className="bk-nav-ico" href="mailto:sabpdo@gmail.com"
     aria-label="Email Sabrina Do"><MailIco/></a>
  </nav>
 </div>;
}
const scrollToId=(id:string)=>document.getElementById(id)?.scrollIntoView(
 {behavior:reduced()?"auto":"smooth"});

/* OG shimmer + blur-up loading (restored Dec 28, 2026): warm shimmer
   fills the frame, tiny blurred copy over it, sharp image crossfades
   in after decode. Shimmer only near viewport. One retry on Wix 400s. */
function Img({src,srcSet:ss,sizes,alt,className,loading,fetchPriority}:
 {src:string;srcSet?:string;sizes?:string;alt:string;className?:string;
  loading?:"lazy"|"eager";fetchPriority?:"high"|"low"|"auto"}){
 const [retry,setRetry]=useState(0);
 const [on,setOn]=useState(false); const [near,setNear]=useState(false);
 const wrapRef=useRef<HTMLSpanElement>(null);
 const thumb=src.includes("static.wixstatic.com")?sized(src,48):undefined;
 const reveal=useCallback((el:HTMLImageElement)=>{
   if(el.decode)el.decode().then(()=>setOn(true)).catch(()=>setOn(true));
   else setOn(true)},[]);
 const refCb=useCallback((el:HTMLImageElement|null)=>{
   if(el&&el.complete&&el.naturalWidth>0)reveal(el)},[reveal]);
 useEffect(()=>{if(on)return;const el=wrapRef.current;if(!el)return;
   if(typeof IntersectionObserver==="undefined"){setNear(true);return}
   const io=new IntersectionObserver(es=>setNear(es.some(e=>e.isIntersecting)),
     {rootMargin:"240px"});
   io.observe(el);return ()=>io.disconnect()},[on]);
 return <span ref={wrapRef}
   className={`blur-wrap${on?" loaded":""}${near&&!on?" shimmering":""}`}>
   {!on&&<span className="blur-shimmer" aria-hidden="true"/>}
   {thumb&&<img className="blur-thumb" src={thumb} alt="" aria-hidden="true"
     decoding="async" draggable={false} loading={loading}/>}
   <img ref={refCb} className={`blur-main${className?" "+className:""}`}
     src={retry?`${src}${src.includes("?")?"&":"?"}retry=${retry}`:src}
     srcSet={retry?undefined:ss} sizes={sizes} alt={alt} loading={loading}
     fetchPriority={fetchPriority} draggable={false} decoding="async"
     onError={()=>{if(retry<1)setTimeout(()=>setRetry(1),600)}}
     onLoad={e=>reveal(e.currentTarget)}/>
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

// Deep links: #/chapter/<id> · #/chapter/<id>/photo/<id>
//             #/selected/photo/<id>  (opened from favorites)
type Route={kind:"home"|"chapter"|"selected";chapterId?:string;photoId?:string};
const parseRoute=(hash:string):Route=>{
 const dec=(v:string)=>{try{return decodeURIComponent(v)}catch{return v}};
 let m=hash.match(/^#\/chapter\/([^/?]+)(?:\/photo\/([^/?]+))?(?:\?view=(?:grid|stream))?$/);
 if(m)return{kind:"chapter",chapterId:dec(m[1]),photoId:m[2]?dec(m[2]):undefined};
 m=hash.match(/^#\/selected\/photo\/([^/?]+)$/);
 if(m)return{kind:"selected",photoId:dec(m[1])};
 return{kind:"home"}};
const chapterHash=(id:string)=>`#/chapter/${encodeURIComponent(id)}`;

/* Lightbox zoom stage: pinch, double-tap/click, wheel, drag-pan when
   zoomed, swipe to step when not. Remounted per photo (key) so zoom
   always resets on navigation. */
function ZoomStage({src,srcSet:imgSrcSet,sizes,thumb,alt,onSwipe}:{src:string;srcSet?:string;sizes?:string;thumb?:string;alt:string;onSwipe:(d:number)=>void}){
 const [imgOn,setImgOn]=useState(false);
 const [retry,setRetry]=useState(0);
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
   className={`bk-lb-stage${t.s>1?" zoomed":""}${imgOn?"":" lb-loading"}`}
   onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
   onPointerCancel={onUp} onClick={e=>e.stopPropagation()}>
  {!imgOn&&<span className="lb-shimmer" aria-hidden="true"/>}
  {thumb&&!imgOn&&<img className="bk-lb-blur" src={thumb} alt="" aria-hidden="true" draggable={false}/>}
  <img ref={imgRef} alt={alt} draggable={false}
    src={retry?`${src}${src.includes("?")?"&":"?"}retry=${retry}`:src}
    srcSet={retry?undefined:imgSrcSet} sizes={sizes}
    onError={()=>{if(retry<1)setTimeout(()=>setRetry(1),600)}}
    className={imgOn?"bk-lb-main on":"bk-lb-main"}
    onLoad={e=>{const el=e.currentTarget;
      if(el.decode)el.decode().then(()=>setImgOn(true)).catch(()=>setImgOn(true));
      else setImgOn(true)}}
    style={{transform:`translate(${t.x}px,${t.y}px) scale(${t.s})`,
      transition:anim?"transform .38s cubic-bezier(.22,1,.36,1)":"none"}}/>
  <div className="bk-lb-zoom" onPointerDown={e=>e.stopPropagation()}
    onClick={e=>e.stopPropagation()} role="group" aria-label="Zoom controls">
    <button aria-label="Zoom out" disabled={t.s<=1} onClick={()=>zoomStep(1/1.5)}>
      <Ico d="M5 12h14"/></button>
    <button aria-label="Reset zoom"
      onClick={()=>{setAnim(!reduced());setT({s:1,x:0,y:0})}}>
      {Math.round(t.s*100)}%</button>
    <button aria-label="Zoom in" disabled={t.s>=4} onClick={()=>zoomStep(1.5)}>
      <Ico d="M12 5v14M5 12h14"/></button>
  </div>
 </div>;
}

/* Spinning chapter ring: chapter covers ride a circle — drag to spin
   with inertia, settles snapped with one chapter at top, slow
   auto-rotate when idle, center preview opens the chapter at top.
   Transform-only rAF; reduced motion = no auto-spin, instant snap. */
function ChapterRing({items,onOpen}:{items:{sec:S;photo:P;count:number}[];
 onOpen:(id:string)=>void}){
 const n=items.length,step=n?360/n:360;
 const wrapRef=useRef<HTMLDivElement>(null);
 const angle=useRef(0),vel=useRef(0),target=useRef<number|null>(null);
 const drag=useRef<{a0:number;ang0:number;last:number;t:number;moved:number;captured:boolean;pointerId:number}|null>(null);
 const draggedAt=useRef(0);
 const hover=useRef(false);
 const [active,setActive]=useState(0);
 const activeRef=useRef(0);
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
   vel.current=vel.current*.6+(stepDa/dt*1000)*.4;d.last=a;d.t=now;
   angle.current=d.ang0+da};
 const onUp=()=>{const d=drag.current;drag.current=null;if(!d)return;
   if(d.moved>4)draggedAt.current=Date.now();
   if(d.moved<3){vel.current=0;return}
   if(Math.abs(vel.current)<=14){vel.current=0;
     target.current=Math.round(angle.current/step)*step}};
 const cur=items[active];
 return <div ref={wrapRef} className="bk-ring" role="group"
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
      className={`bk-ring-item${i===active?" on":""}`}
      style={{"--a":`${i*step}deg`} as React.CSSProperties}
      aria-label={i===active?`Open ${sec.title}`:`Spin to ${sec.title}`}
      onClick={()=>{if(Date.now()-draggedAt.current<250)return;
        if(i===activeRef.current)onOpen(sec.id);else spinTo(i)}}>
      <span className="bk-ring-item-inner">
        <Img src={sized(photo.url,400)} srcSet={srcSet(photo.url,[256,400,560])} sizes="(max-width:640px) 34vw, 220px" alt="" loading="lazy" fetchPriority="low"/>
        <span className="bk-ring-item-label">{sec.title}</span>
      </span>
    </button>))}
  </div>
  <button type="button" className="bk-ring-center"
    aria-label={`Open ${cur.sec.title} chapter`}
    onClick={()=>onOpen(cur.sec.id)}>
    <Img key={cur.photo.id} src={sized(cur.photo.url,560)} srcSet={srcSet(cur.photo.url,[400,560,800])} sizes="(max-width:640px) 56vw, 360px" alt="" loading="eager"/>
    <span className="bk-ring-veil" aria-hidden="true"/>
    <span className="bk-ring-title">{cur.sec.title}</span>
    <span className="bk-ring-meta">{cur.count} photos</span>
  </button>
 </div>;
}



/* OG main-page showcase (restored Dec 28, 2026): chapter titles over
   a full-page photo background. Scrolling moves through the titles
   and the whole background crossfades to that chapter's cover;
   hovering a title previews it, clicking opens the chapter. The
   spinning ring stays below as contents. */
function Showcase({items,onOpen,onAbout,onHome}:
 {items:{sec:S;photo:P;count:number}[];onOpen:(id:string)=>void;
  onAbout:()=>void;onHome:()=>void}){
 const n=items.length;
 const outerRef=useRef<HTMLElement>(null);
 const [active,setActive]=useState(0);
 const [hover,setHover]=useState<number|null>(null);
 const shown=hover??active;
 useEffect(()=>{if(!n)return;let raf=0;
  const on=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
    const el=outerRef.current;if(!el)return;
    const total=el.offsetHeight-innerHeight;
    const prog=total>0?Math.min(1,Math.max(0,-el.getBoundingClientRect().top/total)):0;
    setActive(Math.min(n-1,Math.round(prog*(n-1))))})};
  on();addEventListener("scroll",on,{passive:true});
  addEventListener("resize",on);
  return ()=>{removeEventListener("scroll",on);
    removeEventListener("resize",on);cancelAnimationFrame(raf)}},[n]);
 if(!n)return null;
 const cur=items[shown];
 return <section ref={outerRef} className="bk-showcase"
   style={{height:`calc(100svh + ${(n-1)*58}vh)`}}
   aria-label="Chapters">
  <div className="bk-showcase-sticky">
   {items.map(({sec,photo},i)=>(
    <div key={sec.id} aria-hidden={i!==shown}
      className={`bk-showcase-bg${i===shown?" on":""}`}>
      <Img src={sized(photo.url,1200)}
        srcSet={srcSet(photo.url,[640,960,1280,1600])} sizes="100vw"
        alt="" loading={i===0?"eager":"lazy"}
        fetchPriority={i===0?"high":"low"}/>
    </div>))}
   <div className="bk-showcase-veil" aria-hidden="true"/>
   <div className="bk-showcase-top">
     <SiteHeader dark onHome={onHome} onAbout={onAbout}/>
   </div>
   <ul className="bk-showcase-titles">
    {items.map(({sec,count},i)=>(
     <li key={sec.id}>
      <button className={i===shown?"on":""}
        aria-current={i===shown?"true":undefined}
        onMouseEnter={()=>setHover(i)} onMouseLeave={()=>setHover(null)}
        onFocus={()=>setHover(i)} onBlur={()=>setHover(null)}
        onClick={()=>onOpen(sec.id)}>
        <span className="bk-showcase-name">{sec.title}</span>
        <span className="bk-showcase-count">{count} photos</span>
      </button>
     </li>))}
   </ul>
   <div className="bk-showcase-foot">
     <span key={cur.sec.id} className="bk-showcase-caption">
       {cur.photo.caption}{cur.photo.location?`, ${cur.photo.location}`:""}</span>
     <span className="bk-showcase-progress" aria-hidden="true">
       <span style={{transform:`scaleX(${(shown+1)/n})`}}/></span>
   </div>
  </div>
 </section>;
}

/* OG scrolling stream (restored Dec 28, 2026): horizontal prints with
   center-focus scale/opacity, drag or wheel to scroll, progress line,
   click a print for the full preview. Section header on top. */
function StreamView({sec,photos:ps,subtitle,meta,onPick}:
 {sec:S;photos:P[];subtitle:string;meta:(p:P)=>string;onPick:(i:number)=>void}){
 const ref=useRef<HTMLDivElement>(null);
 const progRef=useRef<HTMLDivElement>(null);
 const drag=useRef<{x:number;left:number;moved:number}|null>(null);
 const paint=useCallback(()=>{const el=ref.current;if(!el)return;
   const mid=el.scrollLeft+el.clientWidth/2;
   el.querySelectorAll<HTMLElement>(".bk-stream-item").forEach(node=>{
     const c=node.offsetLeft+node.offsetWidth/2;
     const d=Math.min(1,Math.abs(c-mid)/(el.clientWidth*.62));
     const inner=node.firstElementChild as HTMLElement|null;
     if(inner){inner.style.transform=
       `scale(${reduced()?1:1.04-d*.13}) translateY(${d*14}px)`;
       inner.style.opacity=String(1-d*.55)}});
   const max=el.scrollWidth-el.clientWidth;
   if(progRef.current)progRef.current.style.transform=
     `scaleX(${max>0?el.scrollLeft/max:0})`},[]);
 useEffect(()=>{paint();const el=ref.current;if(!el)return;
   let raf=0;const on=()=>{cancelAnimationFrame(raf);
     raf=requestAnimationFrame(paint)};
   el.addEventListener("scroll",on,{passive:true});
   const wheel=(e:WheelEvent)=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){
     e.preventDefault();el.scrollLeft+=e.deltaY}};
   el.addEventListener("wheel",wheel,{passive:false});
   addEventListener("resize",on);
   return ()=>{el.removeEventListener("scroll",on);
     el.removeEventListener("wheel",wheel);
     removeEventListener("resize",on);cancelAnimationFrame(raf)}},[paint,ps.length]);
 const by=(d:number)=>ref.current?.scrollBy(
   {left:d*ref.current.clientWidth*.72,behavior:reduced()?"auto":"smooth"});
 return <div className="bk-stream-view">
  <div className="bk-chapter-head bk-stream-head">
    <h2>{sec.title}</h2>
    {subtitle&&<p>{subtitle}</p>}
    <p className="bk-count">{ps.length} photos</p>
  </div>
  {ps.length===0?<p className="bk-empty">No photos in this chapter yet.</p>
  :<>
  <div className="bk-stream" ref={ref} data-lenis-prevent
    aria-label={`${sec.title} photographs, scroll sideways`}
    onPointerDown={e=>{drag.current={x:e.clientX,
      left:ref.current?.scrollLeft||0,moved:0}}}
    onPointerMove={e=>{const d=drag.current,el=ref.current;if(!d||!el)return;
      const dx=e.clientX-d.x;d.moved=Math.max(d.moved,Math.abs(dx));
      if(d.moved>4)el.scrollLeft=d.left-dx}}
    onPointerUp={()=>setTimeout(()=>{drag.current=null},0)}
    onPointerCancel={()=>{drag.current=null}}>
    {ps.map((p,i)=>(
     <button key={p.id} className="bk-stream-item"
       aria-label={`Enlarge photo: ${p.caption||sec.title}`}
       onClick={()=>{if((drag.current?.moved||0)>6)return;onPick(i)}}>
       <span className="bk-stream-inner">
         <Img src={sized(p.url,900)} srcSet={srcSet(p.url,[560,900,1280])}
           sizes="(max-width:640px) 78vw, 720px" alt={p.caption}
           loading={i<3?"eager":"lazy"} fetchPriority={i===0?"high":"low"}/>
         <figcaption>{p.caption}
           {meta(p)&&<span className="bk-where"> — {meta(p)}</span>}</figcaption>
       </span>
     </button>))}
  </div>
  <div className="bk-stream-foot">
    <div className="bk-stream-progress" aria-hidden="true">
      <div ref={progRef} className="bk-stream-progress-fill"/></div>
    {ps.length>1&&<span className="bk-stream-arrows">
      <button aria-label="Scroll stream back" onClick={()=>by(-1)}><ChevLeft/></button>
      <button aria-label="Scroll stream forward" onClick={()=>by(1)}><ChevRight/></button>
    </span>}
  </div>
  </>}
 </div>;
}

/* Spread rhythm: seven plates, then mirrored. One large, two small,
   one wide, one offset single, two small staggered. */
const slotFor=(i:number)=>{
 const mirror=Math.floor(i/7)%2===1,r=i%7;
 if(r===0)return"bk-slot-large";
 if(r===1)return mirror?"bk-slot-pair-a-m":"bk-slot-pair-a";
 if(r===2)return mirror?"bk-slot-pair-b-m":"bk-slot-pair-b";
 if(r===3)return"bk-slot-wide";
 if(r===4)return mirror?"bk-slot-single-l":"bk-slot-single-r";
 if(r===5)return (mirror?"bk-slot-pair-a-m":"bk-slot-pair-a");
 return (mirror?"bk-slot-pair-b-m":"bk-slot-pair-b")+" bk-stagger";
};
const slotSizes=(i:number)=>{const r=i%7;
 return r===3?"100vw":r===0?"(max-width:640px) 100vw, 1100px"
  :r===4?"(max-width:640px) 76vw, 640px":"(max-width:640px) 48vw, 560px"};
const slotWidths=(i:number)=>{const r=i%7;
 return r===0||r===3?[640,960,1280,1600]:[400,640,960]};

export type InitialContent={sections:S[];photos:P[]}|null;
const publicOnly=(d:InitialContent)=>{
 if(!d)return{secs:[] as S[],photos:[] as P[]};
 const ids=new Set(d.sections.map(x=>x.id));
 const pub=d.photos.filter(x=>!x.hidden&&!!x.sectionId&&ids.has(x.sectionId));
 return{secs:d.sections.filter(x=>pub.some(y=>y.sectionId===x.id)),photos:pub}};
export default function Home({initial=null}:{initial?:InitialContent}){
 const [seeded]=useState(()=>publicOnly(initial));
 const [secs,setSecs]=useState<S[]>(seeded.secs);
 const [photos,setPhotos]=useState<P[]>(seeded.photos);
 const [loaded,setLoaded]=useState(seeded.secs.length>0);
 const [loadError,setLoadError]=useState(false);
 const [openId,setOpenId]=useState<string|null>(null);
 const [chaptersOpen,setChaptersOpen]=useState(false);
 const [light,setLight]=useState<{list:P[];idx:number;origin:"chapter"|"selected";chapterId?:string}|null>(null);
 const [currentIdx,setCurrentIdx]=useState(0);
 const [chapterView,setChapterView]=useState<"preview"|"stream"|"all">("preview");
 const [expand,setExpand]=useState<{id:string;photo:P;title:string}|null>(null);
 const filmRef=useRef<HTMLDivElement>(null);
 const chapterRef=useRef<HTMLDivElement>(null);
 const sdRef=useRef(0); const routeReady=useRef(false);
 const secsRef=useRef<S[]>([]); const photosRef=useRef<P[]>([]);
 const lightRef=useRef<typeof light>(null); const openRef=useRef<string|null>(null);
 useEffect(()=>{secsRef.current=secs},[secs]);
 useEffect(()=>{photosRef.current=photos},[photos]);
 useEffect(()=>{lightRef.current=light},[light]);
 useEffect(()=>{openRef.current=openId},[openId]);
 const load=useCallback(()=>{setLoadError(false);
   fetch("/api/content").then(r=>{if(!r.ok)throw new Error(String(r.status));return r.json()})
   .then(d=>{const all:S[]=d.sections||[];const ids=new Set(all.map(s=>s.id));
     // Defense in depth: the public API already excludes the private
     // unassigned pool and hidden photos; never render them here either.
     const pub=(d.photos||[]).filter((p:P)=>!p.hidden&&!!p.sectionId&&ids.has(p.sectionId));
     // A chapter with no public photos stays off the public site and
     // appears on its own once photos are moved into it.
     setSecs(all.filter(s=>pub.some((p:P)=>p.sectionId===s.id)));
     setPhotos(pub);setLoaded(true)})
   .catch(()=>setLoadError(true))},[]);
 // SSR initial content: no /api/content waterfall on first paint.
 useEffect(()=>{if(!seeded.secs.length)load()},[load,seeded.secs.length]);
 const bySec=useCallback((id:string)=>photos.filter(p=>p.sectionId===id),[photos]);
 const pushRoute=useCallback((hash:string)=>{
   if(location.hash===hash)return;
   sdRef.current+=1;history.pushState({sd:sdRef.current},"",hash)},[]);
 const replaceRoute=useCallback((hash:string)=>{
   history.replaceState({sd:sdRef.current},"",hash)},[]);
 const openSec=secs.find(s=>s.id===openId)||null;
 const openPhotos=useMemo(()=>openId?bySec(openId):[],[openId,bySec]);
 const openCategory=useCallback((id:string)=>{
   pushRoute(chapterHash(id));setOpenId(id);setCurrentIdx(0);
   setChapterView("preview");
   setChaptersOpen(false);setLight(null)},[pushRoute]);
 const closeCategory=useCallback(()=>{
   if(sdRef.current>0){history.back();return}
   replaceRoute(location.pathname);setOpenId(null)},[replaceRoute]);
 const goHome=useCallback(()=>{setChaptersOpen(false);setLight(null);
   if(location.hash||location.search)pushRoute(location.pathname);
   setOpenId(null);
   requestAnimationFrame(()=>window.scrollTo({top:0,
     behavior:reduced()?"auto":"smooth"}))},[pushRoute]);
 const switchChapter=(id:string)=>{setChaptersOpen(false);setLight(null);
   // Replace, not push: switching chapters is one visit, so Close
   // exits to home in one click.
   replaceRoute(chapterHash(id));setOpenId(id);setCurrentIdx(0);
   setChapterView("preview")};
 const lightHash=useCallback((l:{origin:"chapter"|"selected";chapterId?:string},pid:string)=>
   l.origin==="selected"?`#/selected/photo/${encodeURIComponent(pid)}`
   :`#/chapter/${encodeURIComponent(l.chapterId||"")}/photo/${encodeURIComponent(pid)}`,[]);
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
     ?chapterHash(l.chapterId):location.pathname);
   setLight(null)},[replaceRoute]);
 const lightPhoto=light?light.list[light.idx]:null;
 // Neighbours at stage size, decoded ahead so swiping lands ready.
 useEffect(()=>{if(!light||light.list.length<2)return;
   [-1,1].forEach(d=>{const n=light.list[(light.idx+d+light.list.length)%light.list.length];
     if(n)warmImage(sized(n.url,1200),srcSet(n.url,[800,1200,1800]),"100vw")})},[light]);
 const applyRoute=useCallback((hash:string,initial=false)=>{
   const route=parseRoute(hash);setChaptersOpen(false);
   const allSecs=secsRef.current,allPhotos=photosRef.current;
   if(route.kind==="chapter"&&route.chapterId&&allSecs.some(x=>x.id===route.chapterId)){
     const list=allPhotos.filter(x=>x.sectionId===route.chapterId);
     setOpenId(route.chapterId);setChapterView("preview");
     const idx=route.photoId?list.findIndex(x=>x.id===route.photoId):-1;
     setCurrentIdx(idx>=0?idx:0);setLight(null);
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
     setTimeout(()=>scrollToId(anchor),initial?350:60);
 },[]);
 useEffect(()=>{const sd=(history.state as any)?.sd;
   if(typeof sd==="number")sdRef.current=sd;
   else history.replaceState({sd:0},"",location.href)},[]);
 useEffect(()=>{const onPop=(e:PopStateEvent)=>{
     sdRef.current=typeof (e.state as any)?.sd==="number"?(e.state as any).sd:0;
     if(routeReady.current)applyRoute(location.hash)};
   addEventListener("popstate",onPop);return ()=>removeEventListener("popstate",onPop)},
  [applyRoute]);
 useEffect(()=>{if(!loaded||routeReady.current)return;routeReady.current=true;
   applyRoute(location.hash,true)},[loaded,applyRoute]);
 useEffect(()=>{document.documentElement.style.overflow=(openId||light||chaptersOpen)?"hidden":"";
   return ()=>{document.documentElement.style.overflow=""}},[openId,light,chaptersOpen]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){if(light)closeLight();
     else if(chaptersOpen)setChaptersOpen(false);
     else if(openId)closeCategory()}
   if(light&&e.key==="ArrowLeft")stepLight(-1);
   if(light&&e.key==="ArrowRight")stepLight(1);
   if(!light&&!chaptersOpen&&openId&&chapterView==="preview"){
     if(e.key==="ArrowLeft")setCurrentIdx(i=>i-1);
     if(e.key==="ArrowRight")setCurrentIdx(i=>i+1)}};
  addEventListener("keydown",key);return ()=>removeEventListener("keydown",key)},
  [light,openId,chaptersOpen,chapterView,closeCategory,closeLight,stepLight]);
 // Chapter ground follows the plate nearest the middle of the screen.
 useEffect(()=>{if(!openId||chapterView!=="all")return;
   const el=chapterRef.current;if(!el)return;
   el.scrollTop=0;let raf=0;
   const onScroll=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
     const mid=el.scrollTop+el.clientHeight/2;let best=0,bd=Infinity;
     el.querySelectorAll<HTMLElement>("[data-plate]").forEach(node=>{
       const c=node.offsetTop+node.offsetHeight/2;
       const d=Math.abs(c-mid);if(d<bd){bd=d;best=Number(node.dataset.plate)}});
     setCurrentIdx(prev=>prev===best?prev:best)})};
   el.addEventListener("scroll",onScroll,{passive:true});
   return ()=>{el.removeEventListener("scroll",onScroll);cancelAnimationFrame(raf)}},
  [openId,chapterView]);
 const previewIdx=openPhotos.length
   ?((currentIdx%openPhotos.length)+openPhotos.length)%openPhotos.length:0;
 const previewPhoto=openPhotos[previewIdx]||null;
 useEffect(()=>{if(!openId||chapterView!=="preview"||openPhotos.length<2)return;
   [-1,1].forEach(d=>{const n=openPhotos[(previewIdx+d+openPhotos.length)%openPhotos.length];
     if(n)warmImage(sized(n.url,1200),srcSet(n.url,[800,1200,1800]),"100vw")})},
  [openId,chapterView,previewIdx,openPhotos]);
 useEffect(()=>{const bar=filmRef.current;
   const on=bar?.querySelector<HTMLElement>(".bk-film-thumb.on");
   if(bar&&on)bar.scrollTo({left:on.offsetLeft-(bar.clientWidth-on.offsetWidth)/2,
     behavior:reduced()?"auto":"smooth"})},[previewIdx,openId,chapterView]);
 /* OG motion (restored): Lenis smooth scroll + GSAP reveals and
    cover parallax on home; spreads rise/parallax inside chapter.
    Stands down for reduced motion; Lenis stops while overlays open. */
 const lenisRef=useRef<Lenis|null>(null);
 useEffect(()=>{if(reduced()||!loaded)return;gsap.registerPlugin(ScrollTrigger);
  const lenis=new Lenis({lerp:.11,smoothWheel:true,wheelMultiplier:1,touchMultiplier:1.4});
  lenisRef.current=lenis;lenis.on("scroll",ScrollTrigger.update);
  const raf=(t:number)=>lenis.raf(t*1000);gsap.ticker.add(raf);gsap.ticker.lagSmoothing(0);
  const ctx=gsap.context(()=>{
   gsap.utils.toArray<HTMLElement>(".reveal").forEach(el=>{
     gsap.from(el,{y:60,opacity:0,duration:1.1,ease:"power3.out",
       scrollTrigger:{trigger:el,start:"top 88%",once:true}})});
   gsap.fromTo(".bk-cover-img",{yPercent:-6,scale:1.12},{yPercent:6,scale:1.12,
     ease:"none",scrollTrigger:{trigger:".bk-cover",start:"top top",
       end:"bottom top",scrub:true}});
   gsap.from(".bk-ring",{scale:.92,opacity:0,duration:1.2,ease:"power3.out",
     scrollTrigger:{trigger:".bk-contents",start:"top 75%",once:true}});
  });
  return ()=>{ctx.revert();gsap.ticker.remove(raf);lenis.destroy();lenisRef.current=null}},
  [loaded]);
 useEffect(()=>{const l=lenisRef.current;if(!l)return;
   if(openId||light||chaptersOpen)l.stop();else l.start()},
  [openId,light,chaptersOpen]);
 useEffect(()=>{if(reduced()||!openId||chapterView!=="all")return;
   const scroller=chapterRef.current;if(!scroller)return;
   gsap.registerPlugin(ScrollTrigger);
   const ctx=gsap.context(()=>{
     gsap.utils.toArray<HTMLElement>(".bk-plate").forEach(el=>{
       gsap.from(el,{y:56,opacity:0,duration:1,ease:"power3.out",
         scrollTrigger:{trigger:el,scroller,start:"top 92%",once:true}});
       const img=el.querySelector(".blur-main");
       if(img)gsap.fromTo(img,{yPercent:-3.5,scale:1.09},{yPercent:3.5,scale:1.09,
         ease:"none",scrollTrigger:{trigger:el,scroller,
           start:"top bottom",end:"bottom top",scrub:true}});
     });
     gsap.from(".bk-chapter-head h2",{y:44,opacity:0,duration:1,ease:"power3.out"});
   },scroller);
   return ()=>ctx.revert()},[openId,chapterView,openPhotos.length]);
 const chapterRgb=useDominant(previewPhoto);
 const lightRgb=useDominant(lightPhoto);
 const meta=(p:P)=>[p.location,p.date].filter(Boolean).join(", ");
 const cover=secs.length?bySec(secs[0].id)[0]:null;
 const aboutPhoto=photos.find(x=>x.caption==="Fatherly Love")
   ||bySec("people-moments")[0]||photos[0]||null;
 const secTitle=(id:string)=>secs.find(x=>x.id===id)?.title||"";
 const nextSec=openSec?secs[(secs.indexOf(openSec)+1)%secs.length]:null;
 const subtitle=openSec&&!/^from the original wix gallery/i.test(openSec.subtitle||"")
   ?openSec.subtitle:"";

 return <main className="bk" aria-busy={!loaded}>
  <h1 className="bk-sr">Sabrina Do Photography</h1>
  {/* Main showcase: chapter titles, background follows scroll */}
  {loaded&&secs.length>0
   ?<Showcase items={secs.map(sec=>({sec,photo:bySec(sec.id)[0],
        count:bySec(sec.id).length})).filter(x=>x.photo)}
      onOpen={openCategory} onHome={goHome}
      onAbout={()=>scrollToId("about")}/>
   :<div className="bk-cover-empty" aria-hidden="true"/>}
  {(!loaded&&loadError||loaded&&secs.length===0)&&
    <button className="bk-retry" onClick={load}>
      Couldn’t load photos — tap to retry</button>}

  {/* Contents: the spinning ring */}
  <section className="bk-contents reveal" id="work" aria-label="Chapters">
    <SiteHeader onHome={goHome} onAbout={()=>scrollToId("about")}/>
    <div className="bk-sec-head"><h2>Chapters</h2>
      {loaded&&secs.length>0&&<span>{secs.length} chapters · {photos.length} photos</span>}</div>
    {loaded&&secs.length>0
      ?<ChapterRing items={secs.map(sec=>({sec,photo:bySec(sec.id)[0],
          count:bySec(sec.id).length})).filter(x=>x.photo)}
          onOpen={id=>{const ph=bySec(id)[0];
            if(reduced()||!ph){openCategory(id);return}
            setExpand({id,photo:ph,title:secTitle(id)});
            setTimeout(()=>{openCategory(id);
              setTimeout(()=>setExpand(null),450)},720)}}/>
      :<div className="bk-ring bk-ring-loading" aria-hidden="true"/>}
  </section>

  <section className="bk-about reveal" id="about">
    <div className="bk-about-grid">
      <div>
        <h2>About</h2>
        <p>I shoot coastlines, mountains, and cities, mostly at golden
          hour, plus the people and details in between.</p>
        <p className="bk-about-links"><a href="/contact">Contact</a>
          <a href="https://www.instagram.com/sabrinaa.do">@sabrinaa.do</a></p>
      </div>
      {aboutPhoto&&<figure>
        <button onClick={()=>openCategory(aboutPhoto.sectionId)}
          aria-label={`Open the ${secTitle(aboutPhoto.sectionId)} chapter`}>
          <Img src={sized(aboutPhoto.url,900)} srcSet={srcSet(aboutPhoto.url,[480,720,960,1200])}
            sizes="(max-width:760px) 92vw, 640px"
            alt={`${aboutPhoto.caption} — photograph by Sabrina Do`} loading="lazy"/>
        </button>
        <figcaption>{aboutPhoto.caption} — {secTitle(aboutPhoto.sectionId)}</figcaption>
      </figure>}
    </div>
  </section>

  <footer className="bk-foot reveal">
    <span>© {new Date().getFullYear()} Sabrina Do Photography</span>
    <a href="https://www.instagram.com/sabrinaa.do">Instagram</a>
    <a href="mailto:sabpdo@gmail.com">Email</a>
    <a href="/contact">Contact</a>
  </footer>

  {expand&&<div className="bk-expand" aria-hidden="true">
    <Img src={sized(expand.photo.url,1200)}
      srcSet={srcSet(expand.photo.url,[640,960,1280,1600])} sizes="100vw"
      alt="" loading="eager" fetchPriority="high"/>
    <span className="bk-expand-title">{expand.title}</span>
  </div>}

  {/* Chapter: full-screen preview first, filmstrip below; the
      varied-size spreads are one tap away under All photos. */}
  {openSec&&<div ref={chapterRef}
    className={`bk-chapter bk-chapter-${chapterView}`} role="dialog"
    aria-modal="true" aria-label={openSec.title}
    style={{backgroundColor:tinted(chapterRgb,.30)}}>
    <SiteHeader dark onHome={goHome}
      onAbout={()=>{closeCategory();setTimeout(()=>scrollToId("about"),80)}}
      actions={<>
        <span className="bk-bar-title">{openSec.title}</span>
        <button onClick={()=>setChaptersOpen(true)}>Chapters</button>
        <span className="bk-view-seg" role="group" aria-label="Chapter view">
          {(["preview","stream","all"] as const).map(v=>
            <button key={v} className={chapterView===v?"on":""}
              aria-pressed={chapterView===v}
              onClick={()=>setChapterView(v)}>
              {v==="all"?"All photos":v[0].toUpperCase()+v.slice(1)}</button>)}
        </span>
        <button onClick={closeCategory}>Close</button>
      </>}/>
    {chapterView==="preview"
    ?(previewPhoto
      ?<div className="bk-preview">
        {openPhotos.length>1&&<>
          <button className="bk-lb-nav bk-lb-prev" aria-label="Previous photo"
            onClick={()=>setCurrentIdx(previewIdx-1)}><ChevLeft/></button>
          <button className="bk-lb-nav bk-lb-next" aria-label="Next photo"
            onClick={()=>setCurrentIdx(previewIdx+1)}><ChevRight/></button></>}
        <ZoomStage key={`preview-${previewPhoto.id}`}
          src={sized(previewPhoto.url,1200)}
          srcSet={srcSet(previewPhoto.url,[800,1200,1800])} sizes="100vw"
          thumb={sized(previewPhoto.url,200)} alt={previewPhoto.caption}
          onSwipe={d=>setCurrentIdx(previewIdx+d)}/>
        <div className="bk-lb-meta">
          {previewPhoto.caption&&<p className="bk-lb-caption">{previewPhoto.caption}</p>}
          {meta(previewPhoto)&&<p className="bk-lb-exif">{meta(previewPhoto)}</p>}
        </div>
        {openPhotos.length>1&&<div className="bk-filmstrip" ref={filmRef}
          role="listbox" aria-label="Chapter photographs">
          {openPhotos.map((ph,i)=>(
            <button key={ph.id} role="option" aria-selected={i===previewIdx}
              className={`bk-film-thumb${i===previewIdx?" on":""}`}
              aria-label={ph.caption||"Untitled photograph"}
              onClick={()=>setCurrentIdx(i)}>
              <img src={sized(ph.url,160)} alt="" loading="lazy"
                decoding="async" draggable={false}/>
            </button>))}
        </div>}
      </div>
      :<p className="bk-empty">No photos in this chapter yet.</p>)
    :chapterView==="stream"
    ?<StreamView sec={openSec} photos={openPhotos} subtitle={subtitle}
        meta={meta} onPick={i=>{setCurrentIdx(i);setChapterView("preview")}}/>
    :<>
    <div className="bk-chapter-head">
      <h2>{openSec.title}</h2>
      {subtitle&&<p>{subtitle}</p>}
      <p className="bk-count">{openPhotos.length} photos</p>
    </div>
    {openPhotos.length===0
      ?<p className="bk-empty">No photos in this chapter yet.</p>
      :<div className="bk-spreads">
        {openPhotos.map((p,i)=>(
        <button key={p.id} data-plate={i} className={`bk-plate ${slotFor(i)}`}
          aria-label={`Enlarge photo: ${p.caption||openSec.title}`}
          onClick={()=>{setCurrentIdx(i);setChapterView("preview")}}>
          <Img src={sized(p.url,i%7===0||i%7===3?1200:640)}
            srcSet={srcSet(p.url,slotWidths(i))} sizes={slotSizes(i)}
            alt={p.caption} loading={i<2?"eager":"lazy"}
            fetchPriority={i===0?"high":i<2?"auto":"low"}/>
          <figcaption>{p.caption}
            {meta(p)&&<span className="bk-where"> — {meta(p)}</span>}</figcaption>
        </button>))}
      </div>}
    {nextSec&&nextSec.id!==openSec.id&&<div className="bk-chapter-end">
      <button onClick={()=>switchChapter(nextSec.id)}>
        <span className="bk-next-label">Next chapter</span>
        <span className="bk-next-title">{nextSec.title}</span>
      </button>
    </div>}
    </>}
  </div>}

  {chaptersOpen&&<div className="bk-chapters" role="dialog" aria-modal="true"
    aria-label="Chapters">
    <button className="bk-chapters-close" autoFocus
      onClick={()=>setChaptersOpen(false)}>Close</button>
    <ul>{secs.map(sec=>(
      <li key={sec.id} style={{animationDelay:`${secs.indexOf(sec)*60}ms`}}><button className={sec.id===openId?"on":""}
        aria-current={sec.id===openId?"true":undefined}
        onClick={()=>switchChapter(sec.id)}>{sec.title}</button></li>))}
    </ul>
  </div>}

  {light&&lightPhoto&&<div className="bk-lightbox" role="dialog" aria-modal="true"
    aria-label={lightPhoto.caption||"Photograph"}
    style={{backgroundColor:tinted(lightRgb,.22)}} onClick={closeLight}>
    <button className="bk-lb-close" autoFocus
      onClick={e=>{e.stopPropagation();closeLight()}}>Close</button>
    {light.list.length>1&&<>
      <button className="bk-lb-nav bk-lb-prev" aria-label="Previous photo"
        onClick={e=>{e.stopPropagation();stepLight(-1)}}><ChevLeft/></button>
      <button className="bk-lb-nav bk-lb-next" aria-label="Next photo"
        onClick={e=>{e.stopPropagation();stepLight(1)}}><ChevRight/></button></>}
    {/* Keys must differ between siblings or React stacks stages. */}
    <ZoomStage key={`stage-${lightPhoto.id}`} src={sized(lightPhoto.url,1200)}
      srcSet={srcSet(lightPhoto.url,[800,1200,1800])} sizes="100vw"
      thumb={sized(lightPhoto.url,200)}
      alt={lightPhoto.caption} onSwipe={stepLight}/>
    <div className="bk-lb-meta" key={`meta-${lightPhoto.id}`}
      onClick={e=>e.stopPropagation()}>
      {lightPhoto.caption&&<p className="bk-lb-caption">{lightPhoto.caption}</p>}
      {(()=>{const bits=[secTitle(lightPhoto.sectionId),
          lightPhoto.location&&lightPhoto.location!==secTitle(lightPhoto.sectionId)
            ?lightPhoto.location:"",
          lightPhoto.date,lightPhoto.camera,lightPhoto.exif].filter(Boolean);
        return bits.length?<p className="bk-lb-exif">{bits.join(", ")}</p>:null})()}
    </div>
  </div>}
 </main>;
}

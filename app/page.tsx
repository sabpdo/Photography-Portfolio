"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import * as THREE from "three";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "./globals.css";
type P={id:string;sectionId:string;url:string;caption:string;location:string;date:string};
type S={id:string;title:string;subtitle:string};
const sized=(u:string,w:number)=>u.includes("static.wixstatic.com")?u.replace(/w_\d+,h_\d+/g,`w_${w},h_${w}`):u;
const reduced=()=>typeof window!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
// Real Wix seed counts (125 photos / 11 chapters) so the loading skeleton
// shows true numbers instead of a broken "0 photos" before /api/content lands.
const EXPECTED=[["Belize",7],["Japan",6],["France",12],["Italy",22],["Peru",9],
["Machu Picchu",7],["Hawaii",7],["Jamaica",7],["Florida",14],["SoCal",25],
["Miscellaneous",9]] as const;
const EXPECTED_TOTAL=EXPECTED.reduce((a,[,n])=>a+n,0);
const Ico=({d}:{d:string})=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);
const ArrowLeft=()=><Ico d="M19 12H5m6-7-7 7 7 7"/>;
const ArrowRight=()=><Ico d="M5 12h14m-6-7 7 7-7 7"/>;
const ChevLeft=()=><Ico d="m14 6-6 6 6 6"/>;
const ChevRight=()=><Ico d="m10 6 6 6-6 6"/>;
const CloseIco=()=><Ico d="M6 6l12 12M18 6L6 18"/>;
const DragIco=()=><Ico d="M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18"/>;

export default function Home(){
 const [secs,setSecs]=useState<S[]>([]); const [photos,setPhotos]=useState<P[]>([]);
 const [light,setLight]=useState<{list:P[];idx:number}|null>(null);
 const [index,setIndex]=useState(false);
 const [loaded,setLoaded]=useState(false); const [loadError,setLoadError]=useState(false);
 const [previewId,setPreviewId]=useState<string|null>(null);
 const [dragHint,setDragHint]=useState(true);
 const lastPointer=useRef("mouse");
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const [active,setActive]=useState(0);
 const [openId,setOpenId]=useState<string|null>(null);
 const [phase,setPhase]=useState<"ring"|"zoom"|"gallery"|"closing">("ring");
 const [sound,setSound]=useState(true); const [time,setTime]=useState("");
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const showcaseRef=useRef<HTMLElement>(null);
 const hoverLock=useRef(0); const timers=useRef<number[]>([]);
 const segRef=useRef(0); const activeRef=useRef(0);
 const stageImgs=useRef<(HTMLImageElement|null)[]>([]);
 const streamRef=useRef<HTMLDivElement>(null);
 const [shot,setShot]=useState(false);
 const applySeg=(v:number)=>{segRef.current=v;const img=stageImgs.current[activeRef.current];
   if(img)img.style.transform=`scale(${1.14-v*.08}) translateY(${(v-.5)*-2.5}%)`};
 const setActiveSeg=(i:number,v:number)=>{activeRef.current=i;setActive(i);requestAnimationFrame(()=>applySeg(v))};
 const load=useCallback(()=>{setLoadError(false);
   fetch("/api/content").then(r=>{if(!r.ok)throw new Error(String(r.status));return r.json()})
   .then(d=>{setSecs(d.sections||[]);setPhotos(d.photos||[]);setLoaded(true)})
   .catch(()=>setLoadError(true))},[]);
 useEffect(()=>{load()},[load]);
 useEffect(()=>{const f=()=>setTime(new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}));f();const t=setInterval(f,30000);return ()=>clearInterval(t)},[]);
 const bySec=useCallback((id:string)=>photos.filter(p=>p.sectionId===id),[photos]);
 const openSec=secs.find(s=>s.id===openId)||null;
 const openPhotos=useMemo(()=>openId?bySec(openId):[],[openId,bySec]);
 const clearTimers=()=>{timers.current.forEach(clearTimeout);timers.current=[]};
 const zoomIn=useCallback(()=>{clearTimers();if(reduced()){setPhase("gallery");return}
   setPhase(p=>p==="ring"?"zoom":p);timers.current.push(window.setTimeout(()=>setPhase("gallery"),950))},[]);
 const openCategory=useCallback((id:string)=>{clearTimers();setOpenId(id);setDragHint(true);setPreviewId(null);
   if(reduced()){setPhase("gallery");return} setPhase("ring");
   timers.current.push(window.setTimeout(()=>{setPhase("zoom");
     timers.current.push(window.setTimeout(()=>setPhase("gallery"),950))},2400))},[]);
 const closeCategory=useCallback(()=>{clearTimers();if(reduced()){setOpenId(null);return}
   setPhase("closing");timers.current.push(window.setTimeout(()=>setOpenId(null),650))},[]);
 useEffect(()=>()=>clearTimers(),[]);
 useEffect(()=>{document.documentElement.style.overflow=openId?"hidden":"";
   return ()=>{document.documentElement.style.overflow=""}},[openId]);
 const openLight=useCallback((list:P[],p:P)=>
   setLight({list,idx:Math.max(0,list.findIndex(x=>x.id===p.id))}),[]);
 const stepLight=useCallback((d:number)=>setLight(l=>l&&l.list.length?
   {...l,idx:(l.idx+d+l.list.length)%l.list.length}:l),[]);
 const lightPhoto=light?light.list[light.idx]:null;
 useEffect(()=>{if(!light||light.list.length<2)return;
   [-1,1].forEach(d=>{const n=light.list[(light.idx+d+light.list.length)%light.list.length];
     if(n){const im=new Image();im.src=sized(n.url,1600)}})},[light]);
 // Touch: first tap previews the chapter (hover equivalent), second tap opens.
 // Mouse/keyboard click opens immediately, as before.
 const onCatClick=(sec:S,si:number)=>{
   if(lastPointer.current==="touch"||lastPointer.current==="pen"){
     if(previewId!==sec.id){hoverLock.current=Date.now()+6000;
       setActiveSeg(si,.35);setPreviewId(sec.id);return}}
   openCategory(sec.id)};
 useEffect(()=>{const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){if(light)setLight(null);else if(openId)closeCategory()}
   if(light&&e.key==="ArrowLeft")stepLight(-1);
   if(light&&e.key==="ArrowRight")stepLight(1);
   if(openId&&phase==="ring"&&(e.key==="Enter"||e.key===" ")){e.preventDefault();zoomIn()}};
  addEventListener("keydown",key);return ()=>removeEventListener("keydown",key)},
  [light,openId,phase,closeCategory,zoomIn,stepLight]);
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
    if(Date.now()>hoverLock.current){if(idx!==activeRef.current){activeRef.current=idx;setActive(idx);setPreviewId(null)}
      applySeg(exact-idx)}})};
  onScroll();addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onScroll);
  return ()=>{removeEventListener("scroll",onScroll);removeEventListener("resize",onScroll);cancelAnimationFrame(raf)}},
  [secs.length]);
 // Three.js warm dust (cute sparkle layer, toggled by Sound On/Off like refs)
 useEffect(()=>{if(reduced()||!sound)return;const canvas=canvasRef.current!;
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
  const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,100);cam.position.z=16;
  const N=140,pos=new Float32Array(N*3),seed=new Float32Array(N);
  for(let i=0;i<N;i++){pos[i*3]=(Math.random()-.5)*30;pos[i*3+1]=(Math.random()-.5)*18;pos[i*3+2]=(Math.random()-.5)*10;seed[i]=Math.random()*6.28}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const mat=new THREE.PointsMaterial({color:0xC9A86A,size:.06,transparent:true,opacity:.55,depthWrite:false});
  const dust=new THREE.Points(geo,mat);scene.add(dust);
  let mx=0,my=0;const move=(e:MouseEvent)=>{mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2};
  addEventListener("mousemove",move);let raf=0;
  const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};
  resize();addEventListener("resize",resize);
  const tick=(t:number)=>{raf=requestAnimationFrame(tick);if(document.hidden)return;
    const p=geo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<N;i++){p.array[i*3+1]+=Math.sin(t*.00018+seed[i])*.0016;p.array[i*3]+=Math.cos(t*.00012+seed[i])*.0011}
    p.needsUpdate=true;cam.position.x+=(mx*.55-cam.position.x)*.03;
    cam.position.y+=(-my*.35-cam.position.y)*.03;cam.lookAt(0,0,0);renderer.render(scene,cam)};
  raf=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(raf);removeEventListener("mousemove",move);removeEventListener("resize",resize);renderer.dispose();geo.dispose();mat.dispose()}},[sound]);

 // Gallery stream: smooth wheel/drag momentum, hidden scrollbar
 useEffect(()=>{if(phase!=="gallery")return;const el=streamRef.current;if(!el)return;
  let target=el.scrollLeft,raf=0,dragging=false,startX=0,startL=0,lastX=0,vel=0,moved=0;
  const max=()=>el.scrollWidth-el.clientWidth;
  const animate=()=>{raf=0;const d=target-el.scrollLeft;
    if(Math.abs(d)<.6){el.scrollLeft=target;el.style.scrollSnapType="";return}
    el.scrollLeft+=d*.14;raf=requestAnimationFrame(animate)};
  const go=(v:number)=>{target=Math.max(0,Math.min(max(),v));el.style.scrollSnapType="none";
    if(!raf)raf=requestAnimationFrame(animate)};
  const wheel=(e:WheelEvent)=>{const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!d)return;const atStart=target<=0&&d<0,atEnd=target>=max()-1&&d>0;
    if(atStart||atEnd)return;e.preventDefault();go(target+d*1.15)};
  const down=(e:PointerEvent)=>{dragging=true;moved=0;startX=lastX=e.clientX;startL=el.scrollLeft;vel=0;
    cancelAnimationFrame(raf);raf=0;el.setPointerCapture(e.pointerId);el.classList.add("dragging")};
  const move=(e:PointerEvent)=>{if(!dragging)return;const dx=e.clientX-startX;moved=Math.max(moved,Math.abs(dx));
    vel=lastX-e.clientX;lastX=e.clientX;target=Math.max(0,Math.min(max(),startL-dx));el.scrollLeft=target};
  const up=()=>{if(!dragging)return;dragging=false;el.classList.remove("dragging");go(target+vel*14)};
  const click=(e:MouseEvent)=>{if(moved>7){e.preventDefault();e.stopPropagation();moved=0}};
  el.addEventListener("wheel",wheel,{passive:false});
  el.addEventListener("pointerdown",down);el.addEventListener("pointermove",move);
  el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up);
  el.addEventListener("click",click,true);
  return ()=>{cancelAnimationFrame(raf);el.removeEventListener("wheel",wheel);
    el.removeEventListener("pointerdown",down);el.removeEventListener("pointermove",move);
    el.removeEventListener("pointerup",up);el.removeEventListener("pointercancel",up);
    el.removeEventListener("click",click,true)}},[phase,openId]);
 const meta=(p:P)=>[p.location,p.date].filter(Boolean).join(" · ");
 const activeSec=secs[active];
 const scatter=secs.slice(0,6).map(s=>bySec(s.id)[1]||bySec(s.id)[0]).filter(Boolean) as P[];
 const ringAll=secs.map(s=>bySec(s.id)[0]).filter(Boolean) as P[];
 const ringPhotos=openPhotos.slice(0,14);

 return <main aria-busy={!loaded}>
  <canvas ref={canvasRef} className="dust"/>
  {/* 1 — Corso: full-bleed photo, tiny top bar, serif category list right-of-center.
      Scrolling scrolls through category images; click a title to enter. */}
  <section ref={showcaseRef} className="showcase corso"
    style={{height:`${Math.max(secs.length||EXPECTED.length,1)*95+40}vh`}} aria-label="Photography categories">
    <div className="stage">
      {secs.map((s,si)=>{if(Math.abs(si-active)>1)return null;const hero=bySec(s.id)[0];return (
        <div key={s.id} className={`stage-bg${si===active?" on":""}`} aria-hidden={si!==active}>
          {hero&&<img ref={el=>{stageImgs.current[si]=el}} src={sized(hero.url,1600)} alt=""
            decoding="async" fetchPriority={si===active?"high":"low"}/>}
          <div className="corso-veil"/></div>)})}
      {!loaded&&<div className="stage-skeleton" aria-hidden="true"/>}
      <div className="corso-top">
        <span>Sabrina Do. Photographer. New York</span>
        <span className="corso-nav"><button onClick={()=>document.getElementById("work")?.scrollIntoView({behavior:"smooth"})}>Work</button>,{" "}
          <button onClick={()=>document.getElementById("about")?.scrollIntoView({behavior:"smooth"})}>About</button>,{" "}
          <button onClick={()=>document.getElementById("contact")?.scrollIntoView({behavior:"smooth"})}>Contact</button></span>
        <span><a href="https://www.instagram.com/sabrinaa.do">Instagram</a>. <a href="mailto:sabpdo@gmail.com">Email</a></span>
      </div>
      <ul className="cat-list corso-list">
        {!loaded?EXPECTED.map(([title,count],si)=>(
          <li key={title} className={si===0?"cat-skel on":"cat-skel"} aria-hidden="true">
            <span className="skel-bar"/><span>{title}</span>
            <span className="cat-skel-count">{count} photos</span></li>))
        :secs.map((s,si)=>(
          <li key={s.id}><button className={si===active?"cat on":"cat"}
            onPointerDown={e=>{lastPointer.current=e.pointerType||"mouse"}}
            onMouseEnter={()=>{hoverLock.current=Date.now()+1600;setActiveSeg(si,.35)}}
            onFocus={()=>{hoverLock.current=Date.now()+1600;setActiveSeg(si,.35)}}
            onClick={()=>onCatClick(s,si)}
            aria-label={`${previewId===s.id?"Open":"Preview or open"} ${s.title}, ${bySec(s.id).length} photos`}>
            {s.title}</button></li>))}
      </ul>
      {loaded&&activeSec&&<button
        className={`open-pill${previewId===activeSec.id?" previewed":""}`}
        onClick={()=>openCategory(activeSec.id)}>
        Open {activeSec.title} · {bySec(activeSec.id).length} photos <ArrowRight/></button>}
      {!loaded&&loadError&&<button className="open-pill previewed" onClick={load}>
        Couldn’t load photos — tap to retry</button>}
      <div className="tap-hint" aria-hidden="true">
        <span className="hint-mouse">Hover to preview · click a chapter to open</span>
        <span className="hint-touch">Tap a chapter to preview · tap again to open</span>
      </div>
      <button className="sound-toggle" onClick={()=>setSound(!sound)}>
        {sound?"Sound On":"Sound Off"}</button>
      <div className="corso-count">{!loaded?(loadError?"Photos didn’t load":
        `Loading ${EXPECTED_TOTAL} photos · ${EXPECTED.length} chapters`)
        :activeSec?`${activeSec.title} — ${bySec(activeSec.id).length} photos · scroll to preview`:""}</div>
    </div>
  </section>

  {/* 2 — Theo Nolan: white, tiny meta top bar, intro left, scattered tilted images */}
  <section className="theo" id="work">
    <div className="theo-top">
      <span><b>Sabrina Do</b><br/><i>Photographer</i></span>
      <span>New York, NY<br/><i>Your time&nbsp; {time}</i></span>
      <span className="theo-nav">WORK&nbsp;&nbsp;ABOUT&nbsp;&nbsp;CONTACT</span>
      <span>IG&nbsp;&nbsp;EM</span>
    </div>
    <div className="theo-body">
      <p className="theo-intro reveal">Independent photographer in New York.
        I shoot places, people, and stage lights, start to finish.</p>
      <div className="theo-scatter">
        {!loaded&&[0,1,2,3,4,5].map(i=>(
          <div key={i} className={`scatter-img sc${i} skel-block`} aria-hidden="true"/>))}
        {scatter.map((p,i)=>(
          <button key={p.id} className={`scatter-img sc${i} reveal`} onClick={()=>openCategory(p.sectionId)}>
            <img src={sized(p.url,800)} alt={p.caption} loading="lazy" decoding="async"/>
            <span>{secs.find(s=>s.id===p.sectionId)?.title} — {p.caption}</span></button>))}
      </div>
      <span className="theo-scroll">[Scroll]</span>
      <button className="theo-sound" onClick={()=>setSound(!sound)}>◂ {sound?"SOUND ON":"SOUND OFF"}</button>
    </div>
  </section>

  {/* 3 — Theo collage: huge bold type, overlapping panels, ring of tilted photos */}
  <section className="collage" id="about">
    <h2 className="huge reveal">STUFF I SHOT<br/>(19–26)</h2>
    <div className="panel panel-a reveal">
      <p className="panel-kicker">Project</p>
      <h3>{activeSec?.title||"Belize"}</h3>
      <div className="panel-meta"><span>Category<br/>Photography</span>
        <span>Photos<br/>{loaded?(activeSec?bySec(activeSec.id).length:0):EXPECTED[0][1]}</span>
        <span>Source<br/>Original Wix</span></div>
      {!loaded&&<div className="panel-img-skel skel-block" aria-hidden="true"/>}
      {activeSec&&bySec(activeSec.id)[0]&&
        <img src={sized(bySec(activeSec.id)[0].url,1000)} alt={bySec(activeSec.id)[0].caption} loading="lazy" decoding="async"/>}
    </div>
    <h2 className="huge huge-2 reveal">THINGS I’M GOOD AT</h2>
    <div className="panel panel-b reveal">
      <p className="theo-intro">I’m Sabrina. Travel, portraits, wildlife,
        and the small moments in between — shot on Canon, kept honest.</p>
      <ul className="good-list">{!loaded?EXPECTED.map(([title,count])=>(
        <li key={title} className="good-skel" aria-hidden="true">
          <span className="skel-bar dark"/><span>{title}</span><span>{count}</span></li>))
        :secs.map(s=>(
        <li key={s.id}><button onClick={()=>openCategory(s.id)}>
          {s.title}<span>{bySec(s.id).length}</span></button></li>))}</ul>
      {!loaded&&<div className="mini-ring-skel skel-block" aria-hidden="true"/>}
      <div className="mini-ring" aria-hidden="true">
        {ringAll.map((p,i)=>{const a=(360/Math.max(ringAll.length,1))*i;return (
          <span key={p.id} className="mini-ring-img"
            style={{transform:`rotate(${a}deg) translateY(calc(var(--mini-r) * -1)) rotate(${i%2?6:-6}deg)`}}>
            <img src={sized(p.url,300)} alt="" loading="lazy" decoding="async"/></span>)})}
      </div>
      <span className="theo-scroll">[Scroll]</span>
    </div>
    <div className="index-row">
      <button className="index-btn" disabled={!loaded} onClick={()=>setIndex(!index)}>
        {!loaded?`Index — loading ${EXPECTED_TOTAL} photos`
          :index?"Hide index":"Index — all "+photos.length+" photos"}</button>
      <a className="index-btn" href="/admin">Admin</a>
    </div>
    {index&&<section className="grid">{photos.map(p=>(
      <figure key={p.id} onClick={()=>openLight(photos,p)}>
        <span className="mat"><img src={sized(p.url,800)} alt={p.caption} loading="lazy" decoding="async"/></span>
        <figcaption>{p.caption} — {p.location}</figcaption></figure>))}</section>}
  </section>

  {/* 4 — Aejeong Han: cream contact, sparkle texture, drawn camera, hover to focus */}
  <section className="talk" id="contact">
    <div className="talk-nav"><span>Home</span><span>Work</span><span>About</span>
      <span className="on">Contact</span><span className="talk-menu">Menu&nbsp; +</span></div>
    <div className="talk-body">
      <div>
        <h2 className="talk-title reveal">Let’s talk.</h2>
        <p>For collaborations and enquiries.</p>
        <a className="talk-link" href="mailto:sabpdo@gmail.com">Contact details <span>↗</span></a>
      </div>
      <div className={`camera-wrap reveal${shot?" shot":""}`}
        onMouseMove={e=>{const r=e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--rx",`${((e.clientY-r.top)/r.height-.5)*-9}deg`);
          e.currentTarget.style.setProperty("--ry",`${((e.clientX-r.left)/r.width-.5)*13}deg`);
          e.currentTarget.style.setProperty("--lx",`${(e.clientX-r.left)/r.width*100}%`);
          e.currentTarget.style.setProperty("--ly",`${(e.clientY-r.top)/r.height*100}%`)}}
        onMouseLeave={e=>{e.currentTarget.style.setProperty("--rx","0deg");e.currentTarget.style.setProperty("--ry","0deg")}}>
        <button type="button" className="camera-btn" aria-label="Camera — hover to focus, click to take a photo"
          onClick={()=>{setShot(true);setTimeout(()=>setShot(false),1400)}}>
        <svg className="camera-svg" viewBox="0 0 520 330" role="img" aria-label="A drawn film camera">
          <ellipse cx="260" cy="292" rx="178" ry="26" fill="#C9D8B4"/>
          <ellipse cx="260" cy="284" rx="152" ry="20" fill="#B7C9A3"/>
          <path d="M96 150 Q40 210 92 262" fill="none" stroke="#8A7D6B" strokeWidth="7" strokeLinecap="round"/>
          <path d="M424 150 Q480 210 428 262" fill="none" stroke="#8A7D6B" strokeWidth="7" strokeLinecap="round"/>
          <g className="cam-photo">
            <rect x="206" y="34" width="108" height="118" rx="4" fill="#FFFDF8" stroke="#E3D9C8"/>
            {photos[0]&&<image href={sized(photos[0].url,400)} x="216" y="44" width="88" height="82" preserveAspectRatio="xMidYMid slice"/>}
            <rect x="232" y="136" width="56" height="6" rx="3" fill="#D8CDBB"/>
          </g>
          <g className="cam-body">
            <rect x="196" y="92" width="128" height="42" rx="14" fill="#2B2620"/>
            <rect x="238" y="104" width="44" height="20" rx="5" fill="#FAF6EF"/>
            <circle cx="138" cy="112" r="17" fill="#C9A86A"/><circle cx="138" cy="112" r="7" fill="#2B2620"/>
            <rect x="372" y="98" width="38" height="18" rx="8" className="cam-shutter" fill="#C96F5A"/>
            <rect x="88" y="128" width="344" height="150" rx="30" fill="#2B2620"/>
            <rect x="88" y="128" width="344" height="44" rx="22" fill="#3A332A"/>
            <rect x="108" y="188" width="58" height="66" rx="14" fill="#3A332A"/>
            <circle cx="138" cy="150" r="10" fill="#FAF6EF"/><circle cx="138" cy="150" r="4.5" fill="#C96F5A"/>
            <circle cx="386" cy="150" r="11" fill="#C9A86A"/>
            <text x="386" y="155" textAnchor="middle" fontSize="12" fill="#2B2620" fontWeight="700">S</text>
            <g className="cam-lens">
              <circle cx="260" cy="208" r="66" fill="#171310"/>
              <circle cx="260" cy="208" r="56" fill="#FAF6EF"/>
              <circle cx="260" cy="208" r="47" fill="#2E3B46"/>
              <g className="cam-aperture">
                {[0,60,120,180,240,300].map(a=>(
                  <path key={a} d="M260 208 L260 164 A44 44 0 0 1 298 186 Z"
                    fill="#4A5B68" opacity=".85" transform={`rotate(${a} 260 208)`}/>))}
              </g>
              <circle className="cam-pupil" cx="260" cy="208" r="17" fill="#10161C"/>
              <circle className="cam-glint" cx="244" cy="192" r="8" fill="#DCEBF2" opacity=".9"/>
              <circle cx="276" cy="226" r="4" fill="#AFCBD8" opacity=".7"/>
            </g>
          </g>
          <g className="cam-flash">
            <path d="M410 62 l7 22 22-8-15 18 20 12-24 3 7 22-17-16-12 20-4-24-23 6 14-19-21-10 24-5-6-22 16 15z" fill="#F2C94C"/>
            <circle cx="410" cy="92" r="13" fill="#FFF3C4"/>
          </g>
          <circle className="cam-dot d1" cx="112" cy="76" r="5" fill="#C9A86A"/>
          <circle className="cam-dot d2" cx="448" cy="196" r="4" fill="#C96F5A"/>
          <circle className="cam-dot d3" cx="70" cy="196" r="4" fill="#9DB8C4"/>
        </svg>
        <span className="camera-hint">hover to focus — click to shoot</span>
        </button>
      </div>
    </div>
    <footer className="talk-foot"><span>© Sabrina Do Photography</span>
      <a href="https://sabrinadophotography.wixsite.com/photo">Original Wix site</a>
      <span>New York — and elsewhere</span></footer>
  </section>

  {/* Click category → rotating ring → zoom → gallery */}
  {openSec&&<div className={`cat-overlay phase-${phase}`} role="dialog" aria-modal="true" aria-label={openSec.title}>
    <div className="theo-top overlay-top">
      <span><b>Sabrina Do</b><br/><i>Photographer</i></span>
      <span>New York, NY<br/><i>Your time&nbsp; {time}</i></span>
      <button className="cat-close" onClick={closeCategory} aria-label="Back to all chapters">
        <ArrowLeft/> Back to all chapters</button>
      <span>IG&nbsp;&nbsp;EM</span>
    </div>
    {(phase==="ring"||phase==="zoom"||phase==="closing")&&
    <div className="ring-wrap" onClick={phase==="ring"?zoomIn:undefined}>
      <span className="sparkle s1">✦</span><span className="sparkle s2">✦</span><span className="sparkle s3">✦</span>
      <div className="ring">
        {ringPhotos.map((p,i)=>{const a=(360/Math.max(ringPhotos.length,1))*i;return (
          <span key={p.id} className="ring-print"
            style={{transform:`rotate(${a}deg) translateY(calc(var(--ring-r) * -1)) rotate(${i%2?6:-6}deg)`}}>
            <img src={sized(p.url,400)} alt={p.caption} decoding="async"/></span>)})}
      </div>
      <div className="ring-center">
        <p className="eyebrow">{openPhotos.length} photos</p>
        <h2>{openSec.title}</h2>
        {phase==="ring"&&<span className="ring-hint">zooming in… tap to hurry ✦</span>}
      </div>
    </div>}
    {phase==="gallery"&&<div className="cat-gallery">
      <h2 className="huge gallery-huge">{openSec.title.toUpperCase()}</h2>
      <p className="layer-sub">{openPhotos.length} photos — drag sideways, tap a photo to enlarge</p>
      <div className="stream-wrap">
      {dragHint&&openPhotos.length>1&&<div className="drag-hint" aria-hidden="true">
        <DragIco/> Drag or swipe sideways</div>}
      <div className="stream" ref={streamRef}
        onScroll={e=>{if(e.currentTarget.scrollLeft>24)setDragHint(false)}}
        onPointerDown={()=>setDragHint(false)}>{openPhotos.map((p,i)=>(
        <button key={p.id} className="print pop-in" style={{animationDelay:`${Math.min(i,10)*.07}s`}}
          onClick={()=>openLight(openPhotos,p)}>
          <span className="mat"><img src={sized(p.url,800)} alt={p.caption} loading="lazy" decoding="async"/></span>
          <span className="cap"><span>{p.caption}</span>{meta(p)&&<span className="where">{meta(p)}</span>}</span>
        </button>))}</div></div>
      <section className="grid cat-grid">{openPhotos.map(p=>(
        <figure key={p.id} onClick={()=>openLight(openPhotos,p)}>
          <span className="mat"><img src={sized(p.url,800)} alt={p.caption} loading="lazy" decoding="async"/></span>
          <figcaption>{p.caption} — {p.location}</figcaption></figure>))}</section>
      <button className="back-btn" onClick={closeCategory}><ArrowLeft/> Back to all chapters</button>
    </div>}
  </div>}

  {light&&lightPhoto&&<div className="lightbox" role="dialog" aria-modal="true"
    aria-label={`${lightPhoto.caption}, photo ${light.idx+1} of ${light.list.length}`}
    onClick={()=>setLight(null)}
    onTouchStart={e=>{const t=e.touches[0];touchStart.current={x:t.clientX,y:t.clientY}}}
    onTouchEnd={e=>{const a=touchStart.current;touchStart.current=null;if(!a)return;
      const t=e.changedTouches[0],dx=t.clientX-a.x,dy=t.clientY-a.y;
      if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy))stepLight(dx<0?1:-1)}}>
    <span className="lb-counter" aria-live="polite">{light.idx+1} / {light.list.length}</span>
    <button className="lb-close" onClick={e=>{e.stopPropagation();setLight(null)}}
      aria-label="Close photo viewer"><CloseIco/> Close</button>
    {light.list.length>1&&<>
      <button className="lb-nav lb-prev" aria-label="Previous photo"
        onClick={e=>{e.stopPropagation();stepLight(-1)}}><ChevLeft/></button>
      <button className="lb-nav lb-next" aria-label="Next photo"
        onClick={e=>{e.stopPropagation();stepLight(1)}}><ChevRight/></button></>}
    <img key={lightPhoto.id} src={sized(lightPhoto.url,1600)} alt={lightPhoto.caption}
      onClick={e=>e.stopPropagation()} draggable={false}/>
    <p onClick={e=>e.stopPropagation()}>
      {lightPhoto.caption}{meta(lightPhoto)?` — ${meta(lightPhoto)}`:""}</p>
    {light.list.length>1&&<span className="lb-hint">
      <span className="hint-mouse">Arrow keys or buttons to browse · Esc to close</span>
      <span className="hint-touch">Swipe to browse · tap outside to close</span></span>}
  </div>}
 </main>;
}

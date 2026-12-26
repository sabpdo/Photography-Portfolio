"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import * as THREE from "three";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "./globals.css";
type P={id:string;sectionId:string;url:string;caption:string;location:string;date:string};
type S={id:string;title:string;subtitle:string};
const reduced=()=>typeof window!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Home(){
 const [secs,setSecs]=useState<S[]>([]); const [photos,setPhotos]=useState<P[]>([]);
 const [light,setLight]=useState<P|null>(null); const [index,setIndex]=useState(false);
 const [active,setActive]=useState(0); const [seg,setSeg]=useState(0); // progress within active category
 const [openId,setOpenId]=useState<string|null>(null);
 const [phase,setPhase]=useState<"ring"|"zoom"|"gallery"|"closing">("ring");
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const showcaseRef=useRef<HTMLElement>(null);
 const hoverLock=useRef(0);
 const timers=useRef<number[]>([]);
 const [word,setWord]=useState(0);
 const WORDS=["travel","concerts","friends","new york"];
 useEffect(()=>{const t=setInterval(()=>setWord(w=>(w+1)%WORDS.length),2600);return ()=>clearInterval(t)},[]);
 useEffect(()=>{fetch("/api/content").then(r=>r.json()).then(d=>{setSecs(d.sections||[]);setPhotos(d.photos||[])})},[]);
 const bySec=useCallback((id:string)=>photos.filter(p=>p.sectionId===id),[photos]);
 const openSec=secs.find(s=>s.id===openId)||null;
 const openPhotos=useMemo(()=>openId?bySec(openId):[],[openId,bySec]);

 const clearTimers=()=>{timers.current.forEach(clearTimeout);timers.current=[]};
 const zoomIn=useCallback(()=>{
   clearTimers();
   if(reduced()){setPhase("gallery");return}
   setPhase(p=>p==="ring"?"zoom":p);
   timers.current.push(window.setTimeout(()=>setPhase("gallery"),950));
 },[]);
 const openCategory=useCallback((id:string)=>{
   clearTimers(); setOpenId(id);
   if(reduced()){setPhase("gallery");return}
   setPhase("ring");
   // let the ring rotate a moment, then zoom through it into the gallery
   timers.current.push(window.setTimeout(()=>{setPhase("zoom");
     timers.current.push(window.setTimeout(()=>setPhase("gallery"),950));},2100));
 },[]);
 const closeCategory=useCallback(()=>{
   clearTimers();
   if(reduced()){setOpenId(null);return}
   setPhase("closing");
   timers.current.push(window.setTimeout(()=>setOpenId(null),650));
 },[]);
 useEffect(()=>()=>clearTimers(),[]);
 // scroll lock while category overlay open
 useEffect(()=>{
   document.documentElement.style.overflow=openId?"hidden":"";
   return ()=>{document.documentElement.style.overflow=""};
 },[openId]);
 // keyboard: escape lightbox first, then category; arrows switch category in showcase
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
     if(e.key==="Escape"){ if(light)setLight(null); else if(openId)closeCategory(); }
     if(!openId&&!light&&(e.key==="ArrowDown"||e.key==="ArrowUp")){
       // only hijack when showcase is on screen
       const el=showcaseRef.current; if(!el)return;
       const r=el.getBoundingClientRect();
       if(r.top<innerHeight&&r.bottom>0){
         e.preventDefault();
         const next=Math.min(secs.length-1,Math.max(0,active+(e.key==="ArrowDown"?1:-1)));
         hoverLock.current=Date.now()+1200; setActive(next); setSeg(0);
       }
     }
     if(openId&&phase==="ring"&&(e.key==="Enter"||e.key===" ")){e.preventDefault();zoomIn()}
   };
   addEventListener("keydown",key); return ()=>removeEventListener("keydown",key);
 },[light,openId,phase,secs.length,active,closeCategory,zoomIn]);

 // Lenis smooth scroll + GSAP hero reveals (Stanley-inspired, original)
 useEffect(()=>{
  if(reduced())return;
  gsap.registerPlugin(ScrollTrigger);
  const lenis=new Lenis({lerp:.09,smoothWheel:true});
  lenis.on("scroll",ScrollTrigger.update);
  const raf=(t:number)=>lenis.raf(t*1000);
  gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
  const ctx=gsap.context(()=>{
   gsap.from(".hero .char",{yPercent:115,rotate:4,duration:1.1,stagger:.028,ease:"power4.out",delay:.15});
   gsap.from(".hero .fade",{y:24,opacity:0,duration:1,stagger:.12,ease:"power3.out",delay:.55});
  });
  return ()=>{ctx.revert();gsap.ticker.remove(raf);lenis.destroy()};
 },[]);
 // scroll-driven category showcase: tall section, sticky stage
 useEffect(()=>{
  if(!secs.length)return;
  let raf=0;
  const onScroll=()=>{
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(()=>{
      const el=showcaseRef.current; if(!el)return;
      const r=el.getBoundingClientRect();
      const total=el.offsetHeight-innerHeight;
      if(total<=0)return;
      const prog=Math.min(1,Math.max(0,-r.top/total)); // 0..1 through showcase
      const exact=prog*secs.length;
      const idx=Math.min(secs.length-1,Math.floor(exact));
      if(Date.now()>hoverLock.current){ setActive(idx); setSeg(exact-idx); }
    });
  };
  onScroll();
  addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onScroll);
  return ()=>{removeEventListener("scroll",onScroll);removeEventListener("resize",onScroll);cancelAnimationFrame(raf)};
 },[secs.length]);
 // Three.js warm dust
 useEffect(()=>{
  if(reduced())return;
  const canvas=canvasRef.current!; const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene=new THREE.Scene(); const cam=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,100); cam.position.z=16;
  const N=260,pos=new Float32Array(N*3),seed=new Float32Array(N);
  for(let i=0;i<N;i++){pos[i*3]=(Math.random()-.5)*30;pos[i*3+1]=(Math.random()-.5)*18;pos[i*3+2]=(Math.random()-.5)*10;seed[i]=Math.random()*6.28}
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const mat=new THREE.PointsMaterial({color:0xB49B78,size:.055,transparent:true,opacity:.5,depthWrite:false,sizeAttenuation:true});
  const dust=new THREE.Points(geo,mat); scene.add(dust);
  let mx=0,my=0; const move=(e:MouseEvent)=>{mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2};
  addEventListener("mousemove",move);
  let raf=0; const tick=(t:number)=>{raf=requestAnimationFrame(tick);
    renderer.setSize(innerWidth,innerHeight,false); cam.aspect=innerWidth/innerHeight; cam.updateProjectionMatrix();
    const p=geo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<N;i++){p.array[i*3+1]+=Math.sin(t*.00018+seed[i])*.0016;p.array[i*3]+=Math.cos(t*.00012+seed[i])*.0011}
    p.needsUpdate=true;
    cam.position.x+=(mx*.55-cam.position.x)*.03;
    cam.position.y+=(-my*.35+scrollY*-.0007-cam.position.y)*.03;
    cam.lookAt(0,0,0); renderer.render(scene,cam)};
  raf=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(raf);removeEventListener("mousemove",move);renderer.dispose();geo.dispose();mat.dispose()};
 },[]);
 const meta=(p:P)=>[p.location,p.date].filter(Boolean).join(" · ");
 const activeSec=secs[active];
 const activePhotos=activeSec?bySec(activeSec.id):[];
 const ringPhotos=openPhotos.slice(0,12);

 return <main>
  <canvas ref={canvasRef} className="dust"/>
  <header className="hero hero-compact">
    <p className="eyebrow fade">Sabrina Do — Photography</p>
    <h1 aria-label="Places, people, and stage lights.">
      {"Places, people,".split("").map((c,i)=><span key={i} className="char-wrap"><span className="char">{c===" "?"\u00A0":c}</span></span>)}
      <br/><em>{"and stage lights.".split("").map((c,i)=><span key={i} className="char-wrap"><span className="char">{c===" "?"\u00A0":c}</span></span>)}</em>
    </h1>
    <p className="rotator fade">currently shooting — <span key={word} className="rot-word">{WORDS[word]}</span></p>
    <nav className="fade">
      <span className="scroll-hint">Scroll — the chapters drift by ↓</span>
      <span className="spacer"/>
      <button onClick={()=>setIndex(!index)}>{index?"Chapters":"Index"}</button>
      <a className="muted" href="/admin">Admin</a>
    </nav>
  </header>

  {index
   ? <section className="grid">{photos.map(p=><figure key={p.id} onClick={()=>setLight(p)}>
       <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
       <figcaption>{p.caption}{meta(p)?` — ${meta(p)}`:""}</figcaption></figure>)}</section>
   : <>
  {/* Scroll showcase: sticky stage, category photos crossfade + drift as you scroll */}
  <section ref={showcaseRef} className="showcase" style={{height:`${Math.max(secs.length,1)*110}vh`}}
    aria-label="Photography chapters">
    <div className="stage">
      {secs.map((s,si)=>{const ps=bySec(s.id);const hero=ps[0];return (
        <div key={s.id} className={`stage-bg${si===active?" on":""}`} aria-hidden={si!==active}>
          {hero&&<img src={hero.url} alt=""
            style={{transform:`scale(${1.12-seg*.07}) translateY(${(seg-.5)*-3}%)`}}/>}
          <div className="stage-veil"/>
          {ps.slice(1,4).map((p,pi)=>(
            <span key={p.id} className={`float-print fp${pi}`}
              style={{transform:`translateY(${(seg-.5)*(pi%2?90:-120)}px) rotate(${pi%2?4:-5}deg)`}}>
              <img src={p.url} alt="" loading="lazy"/></span>))}
        </div>)})}
      <div className="stage-top"><span>Sabrina Do</span><span>Chapters</span>
        <span>{activeSec?`${String(active+1).padStart(2,"0")} / ${String(secs.length).padStart(2,"0")}`:""}</span></div>
      <ul className="cat-list">
        {secs.map((s,si)=>(
          <li key={s.id}>
            <button className={si===active?"cat on":"cat"}
              onMouseEnter={()=>{hoverLock.current=Date.now()+1600;setActive(si);setSeg(.35)}}
              onFocus={()=>{hoverLock.current=Date.now()+1600;setActive(si);setSeg(.35)}}
              onClick={()=>openCategory(s.id)}
              aria-label={`Open ${s.title}, ${bySec(s.id).length} photos`}>
              <span className="cat-num">{String(si+1).padStart(2,"0")}</span>
              <span className="cat-title">{s.title}</span>
              <span className="cat-count">{bySec(s.id).length} prints ↗</span>
            </button>
          </li>))}
      </ul>
      {activeSec&&<p className="stage-sub" key={activeSec.id}>{activeSec.subtitle} — click to step inside ✦</p>}
      <div className="stage-progress" aria-hidden="true">
        {secs.map((s,si)=><span key={s.id} className={si===active?"on":""}/>)}
      </div>
    </div>
  </section>
  <div className="marquee" aria-hidden="true"><div className="marquee-track">
    {[0,1].map(k=><span key={k}>travel — concerts — friends — new york — film &amp; digital —&nbsp;</span>)}
  </div></div>
  </>}

  <footer><span>© Sabrina Do</span>
    <a href="https://sabrinadophotography.wixsite.com/photo">Original Wix site</a>
    <span>New York — and elsewhere</span></footer>

  {/* Category transition: rotating ring of prints → zoom → gallery */}
  {openSec&&<div className={`cat-overlay phase-${phase}`} role="dialog" aria-modal="true" aria-label={openSec.title}>
    <button className="cat-close" onClick={closeCategory}>← All chapters</button>
    {(phase==="ring"||phase==="zoom"||phase==="closing")&&
    <div className="ring-wrap" onClick={phase==="ring"?zoomIn:undefined}
      title={phase==="ring"?"Click to zoom in":""}>
      <span className="sparkle s1">✦</span><span className="sparkle s2">✦</span><span className="sparkle s3">✦</span>
      <div className="ring">
        {ringPhotos.map((p,i)=>{
          const a=(360/Math.max(ringPhotos.length,1))*i;
          return <span key={p.id} className="ring-print"
            style={{transform:`rotate(${a}deg) translateY(calc(var(--ring-r) * -1)) rotate(${i%2?5:-5}deg)`,
              animationDelay:`${i*.35}s`}}>
            <img src={p.url} alt={p.caption}/></span>})}
      </div>
      <div className="ring-center">
        <p className="eyebrow">{openPhotos.length} prints</p>
        <h2>{openSec.title}</h2>
        <p>{openSec.subtitle}</p>
        {phase==="ring"&&<span className="ring-hint">zooming in… tap to hurry ✦</span>}
      </div>
    </div>}
    {phase==="gallery"&&<div className="cat-gallery">
      <div className="layer-head"><span className="layer-num">✦</span><h2>{openSec.title}</h2></div>
      <p className="layer-sub">{openSec.subtitle} · {openPhotos.length} prints — scroll sideways, tap a print</p>
      <div className="stream">{openPhotos.map((p,i)=>
        <button key={p.id} className="print pop-in" style={{animationDelay:`${Math.min(i,10)*.07}s`}}
          onClick={()=>setLight(p)}>
          <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
          <span className="cap"><span>{p.caption}</span>{meta(p)&&<span className="where">{meta(p)}</span>}</span>
        </button>)}</div>
      <section className="grid cat-grid">{openPhotos.map(p=>
        <figure key={p.id} onClick={()=>setLight(p)}>
          <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
          <figcaption>{p.caption}{meta(p)?` — ${meta(p)}`:""}</figcaption></figure>)}</section>
      <button className="back-btn" onClick={closeCategory}>← Back to all chapters</button>
    </div>}
  </div>}

  {light&&<div className="lightbox" onClick={()=>setLight(null)}>
    <span className="close">Close</span>
    <img src={light.url} alt={light.caption}/>
    <p>{light.caption}{meta(light)?` — ${meta(light)}`:""}</p></div>}
 </main>;
}

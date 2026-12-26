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
 const [active,setActive]=useState(0); const [seg,setSeg]=useState(0);
 const [openId,setOpenId]=useState<string|null>(null);
 const [phase,setPhase]=useState<"ring"|"zoom"|"gallery"|"closing">("ring");
 const [sound,setSound]=useState(true); const [time,setTime]=useState("");
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const showcaseRef=useRef<HTMLElement>(null);
 const hoverLock=useRef(0); const timers=useRef<number[]>([]);
 useEffect(()=>{fetch("/api/content").then(r=>r.json()).then(d=>{setSecs(d.sections||[]);setPhotos(d.photos||[])})},[]);
 useEffect(()=>{const f=()=>setTime(new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}));f();const t=setInterval(f,30000);return ()=>clearInterval(t)},[]);
 const bySec=useCallback((id:string)=>photos.filter(p=>p.sectionId===id),[photos]);
 const openSec=secs.find(s=>s.id===openId)||null;
 const openPhotos=useMemo(()=>openId?bySec(openId):[],[openId,bySec]);
 const clearTimers=()=>{timers.current.forEach(clearTimeout);timers.current=[]};
 const zoomIn=useCallback(()=>{clearTimers();if(reduced()){setPhase("gallery");return}
   setPhase(p=>p==="ring"?"zoom":p);timers.current.push(window.setTimeout(()=>setPhase("gallery"),950))},[]);
 const openCategory=useCallback((id:string)=>{clearTimers();setOpenId(id);
   if(reduced()){setPhase("gallery");return} setPhase("ring");
   timers.current.push(window.setTimeout(()=>{setPhase("zoom");
     timers.current.push(window.setTimeout(()=>setPhase("gallery"),950))},2400))},[]);
 const closeCategory=useCallback(()=>{clearTimers();if(reduced()){setOpenId(null);return}
   setPhase("closing");timers.current.push(window.setTimeout(()=>setOpenId(null),650))},[]);
 useEffect(()=>()=>clearTimers(),[]);
 useEffect(()=>{document.documentElement.style.overflow=openId?"hidden":"";
   return ()=>{document.documentElement.style.overflow=""}},[openId]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){if(light)setLight(null);else if(openId)closeCategory()}
   if(openId&&phase==="ring"&&(e.key==="Enter"||e.key===" ")){e.preventDefault();zoomIn()}};
  addEventListener("keydown",key);return ()=>removeEventListener("keydown",key)},
  [light,openId,phase,closeCategory,zoomIn]);
 useEffect(()=>{if(reduced())return;gsap.registerPlugin(ScrollTrigger);
  const lenis=new Lenis({lerp:.09,smoothWheel:true});lenis.on("scroll",ScrollTrigger.update);
  const raf=(t:number)=>lenis.raf(t*1000);gsap.ticker.add(raf);gsap.ticker.lagSmoothing(0);
  const ctx=gsap.context(()=>{gsap.utils.toArray<HTMLElement>(".reveal").forEach(el=>{
    gsap.from(el,{y:60,opacity:0,duration:1.1,ease:"power3.out",
      scrollTrigger:{trigger:el,start:"top 88%"}})})});
  return ()=>{ctx.revert();gsap.ticker.remove(raf);lenis.destroy()}},[secs.length]);
 useEffect(()=>{if(!secs.length)return;let raf=0;
  const onScroll=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
    const el=showcaseRef.current;if(!el)return;const r=el.getBoundingClientRect();
    const total=el.offsetHeight-innerHeight;if(total<=0)return;
    const prog=Math.min(1,Math.max(0,-r.top/total));const exact=prog*secs.length;
    const idx=Math.min(secs.length-1,Math.floor(exact));
    if(Date.now()>hoverLock.current){setActive(idx);setSeg(exact-idx)}})};
  onScroll();addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onScroll);
  return ()=>{removeEventListener("scroll",onScroll);removeEventListener("resize",onScroll);cancelAnimationFrame(raf)}},
  [secs.length]);
 // Three.js warm dust (cute sparkle layer, toggled by Sound On/Off like refs)
 useEffect(()=>{if(reduced()||!sound)return;const canvas=canvasRef.current!;
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,100);cam.position.z=16;
  const N=260,pos=new Float32Array(N*3),seed=new Float32Array(N);
  for(let i=0;i<N;i++){pos[i*3]=(Math.random()-.5)*30;pos[i*3+1]=(Math.random()-.5)*18;pos[i*3+2]=(Math.random()-.5)*10;seed[i]=Math.random()*6.28}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const mat=new THREE.PointsMaterial({color:0xC9A86A,size:.06,transparent:true,opacity:.55,depthWrite:false});
  const dust=new THREE.Points(geo,mat);scene.add(dust);
  let mx=0,my=0;const move=(e:MouseEvent)=>{mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2};
  addEventListener("mousemove",move);let raf=0;
  const tick=(t:number)=>{raf=requestAnimationFrame(tick);
    renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
    const p=geo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<N;i++){p.array[i*3+1]+=Math.sin(t*.00018+seed[i])*.0016;p.array[i*3]+=Math.cos(t*.00012+seed[i])*.0011}
    p.needsUpdate=true;cam.position.x+=(mx*.55-cam.position.x)*.03;
    cam.position.y+=(-my*.35-cam.position.y)*.03;cam.lookAt(0,0,0);renderer.render(scene,cam)};
  raf=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(raf);removeEventListener("mousemove",move);renderer.dispose();geo.dispose();mat.dispose()}},[sound]);
 const meta=(p:P)=>[p.location,p.date].filter(Boolean).join(" · ");
 const activeSec=secs[active];
 const scatter=secs.slice(0,6).map(s=>bySec(s.id)[1]||bySec(s.id)[0]).filter(Boolean) as P[];
 const ringAll=secs.map(s=>bySec(s.id)[0]).filter(Boolean) as P[];
 const ringPhotos=openPhotos.slice(0,14);

 return <main>
  <canvas ref={canvasRef} className="dust"/>
  {/* 1 — Corso: full-bleed photo, tiny top bar, serif category list right-of-center.
      Scrolling scrolls through category images; click a title to enter. */}
  <section ref={showcaseRef} className="showcase corso"
    style={{height:`${Math.max(secs.length,1)*95+40}vh`}} aria-label="Photography categories">
    <div className="stage">
      {secs.map((s,si)=>{const hero=bySec(s.id)[0];return (
        <div key={s.id} className={`stage-bg${si===active?" on":""}`} aria-hidden={si!==active}>
          {hero&&<img src={hero.url} alt=""
            style={{transform:`scale(${1.14-seg*.08}) translateY(${(seg-.5)*-2.5}%)`}}/>}
          <div className="corso-veil"/></div>)})}
      <div className="corso-top">
        <span>Sabrina Do. Photographer. New York</span>
        <span className="corso-nav"><button onClick={()=>document.getElementById("work")?.scrollIntoView({behavior:"smooth"})}>Work</button>,{" "}
          <button onClick={()=>document.getElementById("about")?.scrollIntoView({behavior:"smooth"})}>About</button>,{" "}
          <button onClick={()=>document.getElementById("contact")?.scrollIntoView({behavior:"smooth"})}>Contact</button></span>
        <span><a href="https://www.instagram.com/sabrinaa.do">Instagram</a>. <a href="mailto:sabpdo@gmail.com">Email</a></span>
      </div>
      <ul className="cat-list corso-list">
        {secs.map((s,si)=>(
          <li key={s.id}><button className={si===active?"cat on":"cat"}
            onMouseEnter={()=>{hoverLock.current=Date.now()+1600;setActive(si);setSeg(.35)}}
            onFocus={()=>{hoverLock.current=Date.now()+1600;setActive(si);setSeg(.35)}}
            onClick={()=>openCategory(s.id)}
            aria-label={`Open ${s.title}, ${bySec(s.id).length} photos`}>
            {s.title}</button></li>))}
      </ul>
      <button className="sound-toggle" onClick={()=>setSound(!sound)}>
        {sound?"Sound On":"Sound Off"}</button>
      <div className="corso-count">{activeSec?`${activeSec.title} — ${bySec(activeSec.id).length} photos · scroll ↓ · click to enter`:""}</div>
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
        {scatter.map((p,i)=>(
          <button key={p.id} className={`scatter-img sc${i} reveal`} onClick={()=>openCategory(p.sectionId)}>
            <img src={p.url} alt={p.caption} loading="lazy"/>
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
        <span>Photos<br/>{activeSec?bySec(activeSec.id).length:0}</span>
        <span>Source<br/>Original Wix</span></div>
      {activeSec&&bySec(activeSec.id)[0]&&
        <img src={bySec(activeSec.id)[0].url} alt={bySec(activeSec.id)[0].caption}/>}
    </div>
    <h2 className="huge huge-2 reveal">THINGS I’M GOOD AT</h2>
    <div className="panel panel-b reveal">
      <p className="theo-intro">I’m Sabrina. Travel, portraits, wildlife,
        and the small moments in between — shot on Canon, kept honest.</p>
      <ul className="good-list">{secs.map(s=>(
        <li key={s.id}><button onClick={()=>openCategory(s.id)}>
          {s.title}<span>{bySec(s.id).length}</span></button></li>))}</ul>
      <div className="mini-ring" aria-hidden="true">
        {ringAll.map((p,i)=>{const a=(360/Math.max(ringAll.length,1))*i;return (
          <span key={p.id} className="mini-ring-img"
            style={{transform:`rotate(${a}deg) translateY(calc(var(--mini-r) * -1)) rotate(${i%2?6:-6}deg)`}}>
            <img src={p.url} alt="" loading="lazy"/></span>)})}
      </div>
      <span className="theo-scroll">[Scroll]</span>
    </div>
    <div className="index-row">
      <button className="index-btn" onClick={()=>setIndex(!index)}>
        {index?"Hide index":"Index — all "+photos.length+" photos"}</button>
      <a className="index-btn" href="/admin">Admin</a>
    </div>
    {index&&<section className="grid">{photos.map(p=>(
      <figure key={p.id} onClick={()=>setLight(p)}>
        <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
        <figcaption>{p.caption} — {p.location}</figcaption></figure>))}</section>}
  </section>

  {/* 4 — Aejeong Han: cream contact, sparkle texture, cute bunny + rotary phone */}
  <section className="talk" id="contact">
    <div className="talk-nav"><span>Home</span><span>Work</span><span>About</span>
      <span className="on">Contact</span><span className="talk-menu">Menu&nbsp; +</span></div>
    <div className="talk-body">
      <div>
        <h2 className="talk-title reveal">Let’s talk.</h2>
        <p>For collaborations and enquiries.</p>
        <a className="talk-link" href="mailto:sabpdo@gmail.com">Contact details <span>↗</span></a>
      </div>
      <svg className="bunny-phone reveal" viewBox="0 0 520 300" role="img"
        aria-label="A bunny beside a rotary phone">
        <ellipse cx="180" cy="252" rx="130" ry="34" fill="#B7C9A3"/>
        <ellipse cx="180" cy="240" rx="118" ry="30" fill="#C9D8B4"/>
        <g className="bunny">
          <ellipse cx="168" cy="196" rx="52" ry="36" fill="#FFFDF8"/>
          <circle cx="212" cy="172" r="26" fill="#FFFDF8"/>
          <ellipse cx="200" cy="128" rx="9" ry="34" fill="#FFFDF8" transform="rotate(-14 200 128)"/>
          <ellipse cx="222" cy="130" rx="9" ry="32" fill="#FFFDF8" transform="rotate(10 222 130)"/>
          <ellipse cx="200" cy="132" rx="4" ry="24" fill="#F3C6D3" transform="rotate(-14 200 132)"/>
          <ellipse cx="222" cy="134" rx="4" ry="22" fill="#F3C6D3" transform="rotate(10 222 134)"/>
          <circle cx="220" cy="170" r="3.5" fill="#2B2620"/>
          <ellipse cx="236" cy="180" rx="5" ry="3.5" fill="#E8A2B8"/>
          <ellipse cx="150" cy="226" rx="26" ry="10" fill="#FFFDF8"/>
        </g>
        <path d="M238 196 q30 18 58 4 q24 -12 44 2" fill="none" stroke="#2B2620" strokeWidth="3"/>
        <g className="phone">
          <path d="M330 96 q-44 6 -62 52" fill="none" stroke="#2B2620" strokeWidth="20" strokeLinecap="round"/>
          <path d="M352 118 q14 -26 34 -8 q10 10 22 2 q20 -14 34 6 q30 44 34 96 q2 34 -36 36 l-118 0 q-38 -2 -34 -38 q6 -56 64 -94z" fill="#2B2620"/>
          <circle cx="410" cy="190" r="42" fill="#FAF6EF"/>
          <circle cx="410" cy="190" r="17" fill="#2B2620"/>
          {[0,1,2,3,4,5,6,7,8,9].map(n=>{const a=(n/10)*Math.PI*2-Math.PI/2;
            return <text key={n} x={410+Math.cos(a)*31} y={195+Math.sin(a)*31}
              textAnchor="middle" fontSize="13" fill="#2B2620">{n}</text>})}
        </g>
      </svg>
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
      <button className="cat-close" onClick={closeCategory}>← All chapters</button>
      <span>IG&nbsp;&nbsp;EM</span>
    </div>
    {(phase==="ring"||phase==="zoom"||phase==="closing")&&
    <div className="ring-wrap" onClick={phase==="ring"?zoomIn:undefined}>
      <span className="sparkle s1">✦</span><span className="sparkle s2">✦</span><span className="sparkle s3">✦</span>
      <div className="ring">
        {ringPhotos.map((p,i)=>{const a=(360/Math.max(ringPhotos.length,1))*i;return (
          <span key={p.id} className="ring-print"
            style={{transform:`rotate(${a}deg) translateY(calc(var(--ring-r) * -1)) rotate(${i%2?6:-6}deg)`}}>
            <img src={p.url} alt={p.caption}/></span>)})}
      </div>
      <div className="ring-center">
        <p className="eyebrow">{openPhotos.length} photos</p>
        <h2>{openSec.title}</h2>
        {phase==="ring"&&<span className="ring-hint">zooming in… tap to hurry ✦</span>}
      </div>
    </div>}
    {phase==="gallery"&&<div className="cat-gallery">
      <h2 className="huge gallery-huge">{openSec.title.toUpperCase()}</h2>
      <p className="layer-sub">{openPhotos.length} photos — scroll sideways, tap a photo</p>
      <div className="stream">{openPhotos.map((p,i)=>(
        <button key={p.id} className="print pop-in" style={{animationDelay:`${Math.min(i,10)*.07}s`}}
          onClick={()=>setLight(p)}>
          <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
          <span className="cap"><span>{p.caption}</span>{meta(p)&&<span className="where">{meta(p)}</span>}</span>
        </button>))}</div>
      <section className="grid cat-grid">{openPhotos.map(p=>(
        <figure key={p.id} onClick={()=>setLight(p)}>
          <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
          <figcaption>{p.caption} — {p.location}</figcaption></figure>))}</section>
      <button className="back-btn" onClick={closeCategory}>← Back to all chapters</button>
    </div>}
  </div>}

  {light&&<div className="lightbox" onClick={()=>setLight(null)}>
    <span className="close">Close</span>
    <img src={light.url} alt={light.caption}/>
    <p>{light.caption}{meta(light)?` — ${meta(light)}`:""}</p></div>}
 </main>;
}

"use client";
import {useEffect,useRef,useState} from "react";
import * as THREE from "three";
import gsap from "gsap";
import {ScrollTrigger} from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "./globals.css";
type P={id:string;sectionId:string;url:string;caption:string;location:string;date:string};
type S={id:string;title:string;subtitle:string};
export default function Home(){
 const [secs,setSecs]=useState<S[]>([]); const [photos,setPhotos]=useState<P[]>([]);
 const [light,setLight]=useState<P|null>(null); const [index,setIndex]=useState(false);
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const [word,setWord]=useState(0); const [preview,setPreview]=useState<P|null>(null);
 const prevRef=useRef<HTMLDivElement>(null);
 const WORDS=["travel","concerts","friends","new york"];
 useEffect(()=>{const t=setInterval(()=>setWord(w=>(w+1)%WORDS.length),2600);return ()=>clearInterval(t)},[]);
 // Lenis smooth scroll + GSAP reveals (Stanley Zhao-inspired, original implementation)
 useEffect(()=>{
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  gsap.registerPlugin(ScrollTrigger);
  const lenis=new Lenis({lerp:.09,smoothWheel:true});
  lenis.on("scroll",ScrollTrigger.update);
  const raf=(t:number)=>lenis.raf(t*1000);
  gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
  const ctx=gsap.context(()=>{
   gsap.from(".hero .char",{yPercent:115,rotate:4,duration:1.1,stagger:.028,ease:"power4.out",delay:.15});
   gsap.from(".hero .fade",{y:24,opacity:0,duration:1,stagger:.12,ease:"power3.out",delay:.55});
   gsap.utils.toArray<HTMLElement>(".layer").forEach(layer=>{
     gsap.from(layer.querySelector(".layer-head"),{y:60,opacity:0,duration:1,ease:"power3.out",
       scrollTrigger:{trigger:layer,start:"top 78%"}});
     gsap.from(layer.querySelectorAll(".print"),{y:70,opacity:0,clipPath:"inset(12% 6% 12% 6%)",
       duration:1.1,stagger:.09,ease:"power3.out",
       scrollTrigger:{trigger:layer,start:"top 70%"}});
   });
   gsap.utils.toArray<HTMLElement>(".work-row").forEach((row,i)=>{
     gsap.from(row,{y:36,opacity:0,duration:.9,delay:i*.05,ease:"power3.out",
       scrollTrigger:{trigger:row,start:"top 92%"}});
   });
  });
  return ()=>{ctx.revert();gsap.ticker.remove(raf);lenis.destroy()};
 },[secs,index]);
 useEffect(()=>{ // cursor-following preview lerp
  let x=0,y=0,tx=0,ty=0,raf=0;
  const move=(e:MouseEvent)=>{tx=e.clientX;ty=e.clientY};
  const loop=()=>{raf=requestAnimationFrame(loop);x+=(tx-x)*.12;y+=(ty-y)*.12;
    if(prevRef.current)prevRef.current.style.transform=`translate(${x+28}px,${y-110}px) rotate(${(tx-x)*.02}deg)`};
  addEventListener("mousemove",move);raf=requestAnimationFrame(loop);
  return ()=>{removeEventListener("mousemove",move);cancelAnimationFrame(raf)};
 },[]);
 useEffect(()=>{fetch("/api/content").then(r=>r.json()).then(d=>{setSecs(d.sections);setPhotos(d.photos)})},[]);
 useEffect(()=>{
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas=canvasRef.current!; const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene=new THREE.Scene(); const cam=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,100); cam.position.z=16;
  // Subtle warm dust motes drifting in gallery light — slow, sparse, mature.
  const N=260, pos=new Float32Array(N*3), seed=new Float32Array(N);
  for(let i=0;i<N;i++){ pos[i*3]=(Math.random()-.5)*30; pos[i*3+1]=(Math.random()-.5)*18;
    pos[i*3+2]=(Math.random()-.5)*10; seed[i]=Math.random()*6.28; }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  const mat=new THREE.PointsMaterial({color:0xB49B78,size:.055,transparent:true,opacity:.5,
    depthWrite:false,sizeAttenuation:true});
  const dust=new THREE.Points(geo,mat); scene.add(dust);
  let mx=0,my=0; const move=(e:MouseEvent)=>{mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2};
  addEventListener("mousemove",move);
  let raf=0; const tick=(t:number)=>{ raf=requestAnimationFrame(tick);
    renderer.setSize(innerWidth,innerHeight,false); cam.aspect=innerWidth/innerHeight; cam.updateProjectionMatrix();
    const p=geo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<N;i++){ p.array[i*3+1]+=Math.sin(t*.00018+seed[i])*.0016;
      p.array[i*3]+=Math.cos(t*.00012+seed[i])*.0011; }
    p.needsUpdate=true;
    cam.position.x+=(mx*.55-cam.position.x)*.03;
    cam.position.y+=(-my*.35+scrollY*-.0007-cam.position.y)*.03;
    cam.lookAt(0,0,0);
    renderer.render(scene,cam); };
  raf=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(raf);removeEventListener("mousemove",move);renderer.dispose();geo.dispose();mat.dispose()};
 },[]);
 const meta=(p:P)=>[p.location,p.date].filter(Boolean).join(" · ");
 return <main>
  <canvas ref={canvasRef} className="dust"/>
  <header className="hero">
    <p className="eyebrow fade">Sabrina Do — Photography</p>
    <h1 aria-label="Places, people, and stage lights.">
      {"Places, people,".split("").map((c,i)=><span key={i} className="char-wrap"><span className="char">{c===" "?"\u00A0":c}</span></span>)}
      <br/><em>{"and stage lights.".split("").map((c,i)=><span key={i} className="char-wrap"><span className="char">{c===" "?"\u00A0":c}</span></span>)}</em>
    </h1>
    <p className="rotator fade">currently shooting — <span key={word} className="rot-word">{WORDS[word]}</span></p>
    <hr className="rule fade"/>
    <p className="sub fade">A quiet gallery of travel, concerts, friends, and New York.
      Scroll down through each chapter, sideways through the prints. Select a photograph to view it full size.</p>
    <nav className="fade">{secs.map(s=><a key={s.id} href={`#${s.id}`}>{s.title}</a>)}
      <span className="spacer"/>
      <button onClick={()=>setIndex(!index)}>{index?"Gallery":"Index"}</button>
      <a className="muted" href="/admin">Admin</a></nav>
  </header>
  <div className="marquee" aria-hidden="true"><div className="marquee-track">
    {[0,1].map(k=><span key={k}>travel — concerts — friends — new york — film & digital —&nbsp;</span>)}
  </div></div>
  <section className="works"><p className="eyebrow">Chapters</p>
    {secs.map((s,si)=>{const first=photos.find(p=>p.sectionId===s.id);return (
      <a key={s.id} href={`#${s.id}`} className="work-row"
        onMouseEnter={()=>first&&setPreview(first)} onMouseLeave={()=>setPreview(null)}>
        <span className="work-num">{String(si+1).padStart(2,"0")}</span>
        <span className="work-title">{s.title.toLowerCase()}</span>
        <span className="work-count">{photos.filter(p=>p.sectionId===s.id).length} prints</span>
        <span className="work-arrow">↗</span></a>)})}
  </section>
  {preview&&<div ref={prevRef} className="cursor-preview"><img src={preview.url} alt=""/></div>}
  {index ? <section className="grid">{photos.map(p=><figure key={p.id} onClick={()=>setLight(p)}>
      <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
      <figcaption>{p.caption}{meta(p)?` — ${meta(p)}`:""}</figcaption></figure>)}</section>
  : secs.map((s,si)=><section key={s.id} id={s.id} className="layer">
      <div className="layer-head"><span className="layer-num">{String(si+1).padStart(2,"0")}</span><h2>{s.title}</h2></div>
      <p className="layer-sub">{s.subtitle}</p>
      <div className="stream">{photos.filter(p=>p.sectionId===s.id).map(p=>
        <button key={p.id} className="print" onClick={()=>setLight(p)}>
          <span className="mat"><img src={p.url} alt={p.caption} loading="lazy"/></span>
          <span className="cap"><span>{p.caption}</span>{meta(p)&&<span className="where">{meta(p)}</span>}</span>
        </button>)}</div>
    </section>)}
  <footer><span>© Sabrina Do</span>
    <a href="https://sabrinadophotography.wixsite.com/photo">Original Wix site</a>
    <span>New York — and elsewhere</span></footer>
  {light&&<div className="lightbox" onClick={()=>setLight(null)}>
    <span className="close">Close</span>
    <img src={light.url} alt={light.caption}/>
    <p>{light.caption}{meta(light)?` — ${meta(light)}`:""}</p></div>}
 </main>;
}

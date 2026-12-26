"use client";
import {useEffect,useRef,useState} from "react";
import * as THREE from "three";
import "./globals.css";
type P={id:string;sectionId:string;url:string;caption:string;location:string;date:string};
type S={id:string;title:string;subtitle:string};
export default function Home(){
 const [secs,setSecs]=useState<S[]>([]); const [photos,setPhotos]=useState<P[]>([]);
 const [light,setLight]=useState<P|null>(null); const [index,setIndex]=useState(false);
 const canvasRef=useRef<HTMLCanvasElement>(null);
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
    <p className="eyebrow">Sabrina Do — Photography</p>
    <h1>Places, people,<br/><em>and stage lights.</em></h1>
    <hr className="rule"/>
    <p className="sub">A quiet gallery of travel, concerts, friends, and New York.
      Scroll down through each chapter, sideways through the prints. Select a photograph to view it full size.</p>
    <nav>{secs.map(s=><a key={s.id} href={`#${s.id}`}>{s.title}</a>)}
      <span className="spacer"/>
      <button onClick={()=>setIndex(!index)}>{index?"Gallery":"Index"}</button>
      <a className="muted" href="/admin">Admin</a></nav>
  </header>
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

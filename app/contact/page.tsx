"use client";
import {useState} from "react";
import "../globals.css";
const Ico=({d}:{d:string})=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);
const ArrowUpRight=()=><Ico d="M7 17 17 7M8 7h9v9"/>;
const MailIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>);
const IgIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>
 <circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>);
export default function Contact(){
 const [shot,setShot]=useState(false);
 return <main>
  <section className="talk talk-page">
    <nav className="talk-nav" aria-label="Primary"><a href="/">Home</a><a href="/#work">Work</a><a href="/#about">About</a>
      <span className="on" aria-current="page">Contact</span></nav>
    <div className="talk-body">
      <div>
        <h1 className="talk-title">Let’s talk.</h1>
        <p>For collaborations, prints, and enquiries.</p>
        <p className="talk-meta">
          <a href="mailto:sabpdo@gmail.com"><MailIco/> sabpdo@gmail.com</a><br/>
          <a href="https://www.instagram.com/sabrinaa.do"><IgIco/> @sabrinaa.do</a></p>
        <a className="talk-link" href="mailto:sabpdo@gmail.com">Email Sabrina <ArrowUpRight/></a>
      </div>
      <div className={`camera-wrap${shot?" shot":""}`}
        onMouseMove={e=>{const r=e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--rx",`${((e.clientY-r.top)/r.height-.5)*-9}deg`);
          e.currentTarget.style.setProperty("--ry",`${((e.clientX-r.left)/r.width-.5)*13}deg`);
          e.currentTarget.style.setProperty("--lx",`${(e.clientX-r.left)/r.width*100}%`);
          e.currentTarget.style.setProperty("--ly",`${(e.clientY-r.top)/r.height*100}%`)}}
        onMouseLeave={e=>{e.currentTarget.style.setProperty("--rx","0deg");e.currentTarget.style.setProperty("--ry","0deg")}}>
        <button type="button" className="camera-btn" aria-label="Take a photo"
          onClick={()=>{setShot(true);setTimeout(()=>setShot(false),1400)}}>
        <svg className="camera-svg line-camera" viewBox="0 0 520 330" role="img" aria-label="Line drawing of a camera">
          <g fill="none" stroke="#2B2620" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M110 118 h72 l18-26 h120 l18 26 h72 a18 18 0 0 1 18 18 v118 a18 18 0 0 1-18 18 H110 a18 18 0 0 1-18-18 V136 a18 18 0 0 1 18-18 Z"/>
            <path d="M92 158 h336"/>
            <circle cx="140" cy="104" r="13"/><path d="M140 91 v-10 M128 104 h24"/>
            <rect x="368" y="92" width="42" height="12" rx="6" className="cam-shutter"/>
            <rect x="118" y="176" width="46" height="58" rx="8"/>
            <circle cx="140" cy="140" r="6"/>
            <g className="cam-lens">
              <circle cx="260" cy="196" r="62"/>
              <circle cx="260" cy="196" r="48"/>
              <g className="cam-aperture">
                {[0,60,120,180,240,300].map(a=>(
                  <path key={a} d="M260 196 L260 150" transform={`rotate(${a} 260 196)`}/>))}
              </g>
              <circle className="cam-pupil" cx="260" cy="196" r="18"/>
            </g>
            <path d="M150 300 h220" stroke="#C9BBA3"/>
          </g>
        </svg>
        </button>
      </div>
    </div>
    <footer className="talk-foot"><span>© Sabrina Do Photography</span>
      <span>New York — and elsewhere</span><a className="foot-admin" href="/admin">admin</a></footer>
  </section>
 </main>;
}

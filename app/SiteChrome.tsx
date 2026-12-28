"use client";

/* Shared homepage/contact chrome. Keep the markup in one place so the
   header height, type, spacing, and footer cannot drift by page. */
export const ChromeIco=({d}:{d:string})=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);

export function SiteHeader({dark,onHome,onAbout,onChapters,onClose,current}:
 {dark?:boolean;onHome?:()=>void;onAbout?:()=>void;
  onChapters?:()=>void;onClose?:()=>void;current?:"contact"}){
 return <div className={`bk-top${dark?" bk-top-dark":""}`}>
  <a className="bk-name" href="/" aria-label="Sabrina Do — home"
    onClick={onHome?e=>{e.preventDefault();onHome()}:undefined}>Sabrina Do</a>
  <nav aria-label="Primary">
   {onChapters
    ?<button onClick={onChapters}>Chapters</button>
    :<a href="/#work">Chapters</a>}
   {onAbout
    ?<button onClick={onAbout}>About</button>
    :<a href="/#about">About</a>}
   {current==="contact"
    ?<span className="on" aria-current="page">Contact</span>
    :<a href="/contact">Contact</a>}
   {onClose&&<button className="bk-close-x" aria-label="Close chapter"
     onClick={onClose}><ChromeIco d="M6 6l12 12M18 6L6 18"/></button>}
  </nav>
 </div>;
}

export function SiteFooter(){
 return <footer className="bk-bottom-bar">
  <span>© {new Date().getFullYear()} Sabrina Do Photography</span>
  <a href="https://www.instagram.com/sabrinaa.do">Instagram</a>
 </footer>;
}

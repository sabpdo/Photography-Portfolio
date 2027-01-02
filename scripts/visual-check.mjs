// Visual/layout regression checks at phone widths (320 + 390).
//
//   npm run build && npm start        # terminal 1
//   npm run test:visual               # terminal 2
//   BASE_URL=https://sabrina-photography.vercel.app npm run test:visual
//
// Screenshots land in visual-out/ (gitignored). Assertions cover the
// mobile failure modes from the audits: horizontal overflow, header
// wrapping/overlap, showcase titles reaching the header, ring bleed,
// caption-bar bloat, and off-screen prev/next buttons. Uses
// playwright-core with a locally installed Chromium
// (CHROME_PATH overrides discovery).
import {chromium} from "playwright-core";
import {existsSync,mkdirSync,readdirSync} from "node:fs";
import {homedir} from "node:os";
import {join} from "node:path";

const base=(process.env.BASE_URL||"http://localhost:3000").replace(/\/$/,"");
const out=process.env.VISUAL_OUT||"visual-out";
mkdirSync(out,{recursive:true});

function findChrome(){
 if(process.env.CHROME_PATH&&existsSync(process.env.CHROME_PATH))
  return process.env.CHROME_PATH;
 const cache=join(homedir(),".cache","ms-playwright");
 if(existsSync(cache))
  for(const dir of readdirSync(cache).filter(d=>d.startsWith("chromium")).sort().reverse()){
   for(const rel of ["chrome-linux64/chrome","chrome-linux/chrome",
     "chrome-mac/Chromium.app/Contents/MacOS/Chromium"])
    if(existsSync(join(cache,dir,rel)))return join(cache,dir,rel);
  }
 return undefined; // playwright-core default lookup
}

const failures=[];
const check=(ok,label)=>{if(!ok)failures.push(label);
 console.log(`${ok?"ok  ":"FAIL"} ${label}`)};

const browser=await chromium.launch(
 {executablePath:findChrome(),args:["--no-sandbox"]});
for(const width of [320,390]){
 const ctx=await browser.newContext({
  viewport:{width,height:844},deviceScaleFactor:2,
  isMobile:true,hasTouch:true});
 const page=await ctx.newPage();
 // Deterministic fixture content (seed ships without photo URLs, and
 // production content is in Neon): long chapter titles included so
 // header/title overlap is actually exercised.
 const secs=["Coastlines","Mountains & Altitude","Cities",
  "Golden Hour & Night","People & Moments","Details"]
  .map((title,i)=>({id:title.toLowerCase().replace(/[^a-z]+/g,"-"),
   title,subtitle:"",sort:i,coverX:50,coverY:50,coverZoom:1,hidden:false}));
 const fixture={configured:true,sections:secs,
  photos:secs.flatMap((sec,i)=>[0,1,2].map(j=>({
   id:`fixture-${i}-${j}`,sectionId:sec.id,url:"/og-photo",
   caption:j===0?"Weathering the Storm":"Fixture photo",
   location:"Hawaii",date:"",sort:j,favorite:j===0,hidden:false}))),
  profile:{name:"Sabrina Do",title:"",bio:"Fixture bio.",
   aboutImageUrl:"",profileImageUrl:"/api/photo/__profile",
   instagramUrl:"https://www.instagram.com/sabrinaa.do",
   photoMaxWidth:1600,photoWatermark:false}};
 await page.route("**/api/content",route=>route.fulfill(
  {contentType:"application/json",body:JSON.stringify(fixture)}));
 const errors=[];
 page.on("pageerror",e=>errors.push(String(e)));
 page.on("console",m=>{if(m.type()==="error"&&
   !/status of 401/.test(m.text()))errors.push(m.text())});

 await page.goto(base+"/",{waitUntil:"networkidle",timeout:60000});
 await page.waitForTimeout(1200);
 await page.screenshot({path:`${out}/home-${width}.png`});
 const home=await page.evaluate(()=>{
  const r=el=>el?el.getBoundingClientRect():null;
  const header=r(document.querySelector(".bk-showcase-top"));
  const titles=[...document.querySelectorAll(".bk-showcase-name")]
   .map(r);
  const nav=[...document.querySelectorAll(".bk-showcase-top nav>*")]
   .map(r);
  return {sw:document.documentElement.scrollWidth,iw:innerWidth,
   headerBottom:header?header.bottom:0,
   firstTitleTop:titles.length?Math.min(...titles.map(t=>t.top)):0,
   titleCount:titles.length,
   navRows:new Set(nav.map(n=>Math.round(n.top))).size,
   hasRing:!!document.querySelector(".bk-ring"),
   bodyText:document.body.innerText};
 });
 check(home.sw<=home.iw,`${width} home no horizontal overflow (${home.sw}<=${home.iw})`);
 check(home.navRows<=1,`${width} home header nav on one row`);
 check(home.firstTitleTop>=home.headerBottom,
  `${width} showcase titles clear the header`);
 check(home.hasRing,`${width} chapter ring present`);
 check(!/competition|places/i.test(home.bodyText.split("About")[0]),
  `${width} home has no Competition/Places index section`);

 await page.evaluate(()=>
  document.querySelector(".bk-contents")?.scrollIntoView());
 await page.waitForTimeout(1000);
 await page.screenshot({path:`${out}/ring-${width}.png`});
 const ring=await page.evaluate(()=>{
  const items=[...document.querySelectorAll(".bk-ring-item")]
   .map(el=>el.getBoundingClientRect());
  return {left:Math.min(...items.map(i=>i.left)),
   right:Math.max(...items.map(i=>i.right)),iw:innerWidth};
 });
 check(ring.left>=-1&&ring.right<=ring.iw+1,
  `${width} ring items inside viewport (${Math.round(ring.left)}..${Math.round(ring.right)})`);

 await page.goto(base+"/#/chapter/coastlines",
  {waitUntil:"networkidle",timeout:60000});
 await page.waitForTimeout(1200);
 await page.screenshot({path:`${out}/chapter-${width}.png`});
 const chapter=await page.evaluate(()=>{
  const r=sel=>{const el=document.querySelector(sel);
   return el?el.getBoundingClientRect():null};
  const cap=r(".bk-caption-bar"),prev=r(".bk-lb-prev"),
   next=r(".bk-lb-next"),zoom=r(".bk-zoom button");
  return {sw:document.documentElement.scrollWidth,iw:innerWidth,
   capH:cap?cap.height:0,
   prevLeft:prev?prev.left:0,nextRight:next?next.right:0,
   zoomH:zoom?zoom.height:0};
 });
 check(chapter.sw<=chapter.iw,`${width} chapter no horizontal overflow`);
 check(chapter.capH>0&&chapter.capH<=120,
  `${width} caption bar compact (${Math.round(chapter.capH)}px)`);
 check(chapter.prevLeft>=-1&&chapter.nextRight<=chapter.iw+1,
  `${width} prev/next buttons on-screen`);
 check(chapter.zoomH>=40,`${width} zoom tap target >=40px`);

 for(const [name,path] of [["prints","/prints"],["contact","/contact"],
   ["admin","/admin"]]){
  await page.goto(base+path,{waitUntil:"networkidle",timeout:60000});
  await page.waitForTimeout(1600);
  await page.screenshot({path:`${out}/${name}-${width}.png`});
  const m=await page.evaluate(()=>({
   sw:document.documentElement.scrollWidth,iw:innerWidth,
   navRows:new Set([...document.querySelectorAll(".bk-top nav>*")]
     .map(el=>Math.round(el.getBoundingClientRect().top))).size}));
  check(m.sw<=m.iw,`${width} ${name} no horizontal overflow`);
  if(name!=="admin")
   check(m.navRows<=1,`${width} ${name} header nav on one row`);
 }
 check(errors.length===0,`${width} no page errors ${errors[0]||""}`);
 await ctx.close();
}
await browser.close();
if(failures.length){
 console.error(`\n${failures.length} visual check(s) failed`);
 process.exit(1);
}
console.log(`\nAll visual checks passed. Screenshots in ${out}/`);

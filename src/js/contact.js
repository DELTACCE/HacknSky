const $=i=>document.getElementById(i);
const phone=$("cp-phone"),screen=phone.querySelector(".cp-screen"),views=[...document.querySelectorAll(".cp-view")];
const calm=matchMedia("(prefers-reduced-motion:reduce)").matches;
let cur=$("cp-home"),last;

/* every screen is always mounted; "on" decides which one is showing */
views.forEach(v=>{v.hidden=false;v.querySelectorAll(":scope > *").forEach((c,i)=>c.style.setProperty("--i",i))});
const set=(v,on)=>{v.classList.toggle("on",on);v.inert=!on;v.setAttribute("aria-hidden",String(!on))};
views.forEach(v=>set(v,v===cur));

const go=(id,from)=>{
  const next=$(id);if(next===cur)return;
  if(from){const s=screen.getBoundingClientRect(),r=from.getBoundingClientRect();
    next.style.transformOrigin=((r.left+r.width/2-s.left)/s.width*100)+"% "+((r.top+r.height/2-s.top)/s.height*100)+"%"}
  set(cur,false);set(next,true);cur=next;
  (id==="cp-home"?last:next.querySelector(".cp-back"))?.focus({preventScroll:true});
};
const home=()=>go("cp-home");
document.querySelectorAll("button.cp-app").forEach(b=>b.addEventListener("click",()=>{last=b;go(b.dataset.v,b.querySelector("i"))}));
document.querySelectorAll(".cp-back,.cp-bar").forEach(b=>b.addEventListener("click",home));
addEventListener("keydown",e=>e.key==="Escape"&&home());

/* swipe up from the bottom edge to go home; swipe right from the left edge to go back */
let sx,sy;
screen.addEventListener("pointerdown",e=>{const r=screen.getBoundingClientRect();sx=e.clientX-r.left<28||r.bottom-e.clientY<46?e.clientX:null;sy=e.clientY;if(sx!==null)sx=[sx,e.clientX-r.left<28]});
screen.addEventListener("pointerup",e=>{if(!sx||cur.id==="cp-home")return;const dx=e.clientX-sx[0],dy=e.clientY-sy;if(dy<-50&&Math.abs(dx)<60||sx[1]&&dx>70&&Math.abs(dy)<60)home();sx=null});

/* tilt follows the pointer on desktop and the finger on touch screens */
if(!calm){
  const tilt=(x,y)=>{const s=phone.style;s.setProperty("--y",(x/innerWidth-.65)*28+"deg");s.setProperty("--x",(.5-y/innerHeight)*12+"deg")};
  if(matchMedia("(hover:hover)").matches)addEventListener("pointermove",e=>tilt(e.clientX,e.clientY));
  else{const k=e=>{const r=phone.getBoundingClientRect(),m=(a,b,c)=>Math.max(a,Math.min(b,c));
      const s=phone.style;s.setProperty("--y",m(-14,14,(e.clientX-r.left-r.width/2)/r.width*28)+"deg");s.setProperty("--x",m(-6,6,(r.top+r.height/2-e.clientY)/r.height*12)+"deg")};
    phone.addEventListener("pointermove",k);phone.addEventListener("pointerup",()=>{phone.style.removeProperty("--y");phone.style.removeProperty("--x")})}
}

/* ring now and then while the home screen is showing */
if(!calm){let n=0;const ring=()=>{if(cur.id==="cp-home"&&!document.hidden){phone.classList.remove("ring");void phone.offsetWidth;phone.classList.add("ring")}};
  setTimeout(()=>{ring();setInterval(ring,9000)},2200)}

/* live clock and countdown */
const tick=()=>{$("cp-time").textContent=new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
  const d=$("cp-count");if(!d)return;const ms=Date.parse("2027-01-22T00:00:00+05:30")-Date.now();
  if(ms<=0){d.textContent=ms>-2*864e5?"Happening now":"See you next year";return}
  const m=Math.floor(ms/6e4);d.textContent="Starts in "+Math.floor(m/1440)+"d "+String(Math.floor(m%1440/60)).padStart(2,"0")+"h "+String(m%60).padStart(2,"0")+"m"};
tick();setInterval(tick,15000);

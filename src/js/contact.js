const $=i=>document.getElementById(i);
let last;
const show=v=>document.querySelectorAll(".cp-view").forEach(e=>e.hidden=e.id!==v);
document.querySelectorAll("button.cp-app").forEach(b=>b.onclick=()=>{last=b;show(b.dataset.v);$(b.dataset.v).querySelector(".cp-back").focus({preventScroll:true})});
const home=()=>{show("cp-home");last&&last.focus({preventScroll:true})};
document.querySelectorAll(".cp-back,.cp-bar").forEach(b=>b.onclick=home);
addEventListener("keydown",e=>e.key==="Escape"&&home());
if(matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches)addEventListener("pointermove",e=>{const s=$("cp-phone").style;s.setProperty("--y",(e.clientX/innerWidth-.65)*28+"deg");s.setProperty("--x",(.5-e.clientY/innerHeight)*12+"deg")});
const tick=()=>$("cp-time").textContent=new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});tick();setInterval(tick,10000);

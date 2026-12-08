(()=>{'use strict';
const menu=document.getElementById('menuToggle');
const nav=document.getElementById('navigation');
const bar=document.getElementById('readProgress');
const worldStage=document.getElementById('worldStage');
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');

function closeMenu(returnFocus=false){
 if(!menu||!nav)return;
 nav.classList.remove('open');
 menu.setAttribute('aria-expanded','false');
 menu.setAttribute('aria-label','باز کردن منو');
 menu.textContent='☰';
 if(returnFocus)menu.focus();
}
if(menu&&nav){
 menu.addEventListener('click',()=>{
  const open=nav.classList.toggle('open');
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'بستن منو':'باز کردن منو');
  menu.textContent=open?'×':'☰';
 });
 nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>closeMenu()));
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&nav.classList.contains('open'))closeMenu(true);
 });
 window.addEventListener('resize',()=>{if(window.innerWidth>700)closeMenu();},{passive:true});
}

let progressFrame=0;
function updateProgress(){
 if(!bar||progressFrame)return;
 progressFrame=requestAnimationFrame(()=>{
  progressFrame=0;
  const max=document.documentElement.scrollHeight-window.innerHeight;
  const amount=max>0?Math.min(100,Math.max(0,window.scrollY/max*100)):0;
  bar.style.width=amount+'%';
 });
}
window.addEventListener('scroll',updateProgress,{passive:true});
window.addEventListener('resize',updateProgress,{passive:true});
window.addEventListener('pageshow',updateProgress,{passive:true});
updateProgress();

const stops=[...document.querySelectorAll('[data-world-stop]')];
if('IntersectionObserver'in window&&stops.length){
 const observer=new IntersectionObserver(entries=>{
  const candidates=entries.filter(entry=>entry.isIntersecting);
  if(!candidates.length)return;
  candidates.sort((a,b)=>Math.abs(a.boundingClientRect.top-window.innerHeight*.38)-Math.abs(b.boundingClientRect.top-window.innerHeight*.38));
  const active=candidates[0].target.dataset.worldStop||candidates[0].target.id;
  if(worldStage)worldStage.dataset.activeStop=active;
  document.body.dataset.activeSection=active;
  nav?.querySelectorAll('a[href^="#"]').forEach(link=>{
   if(link.getAttribute('href')==='#'+active)link.setAttribute('aria-current','location');
   else link.removeAttribute('aria-current');
  });
 },{rootMargin:'-18% 0px -38% 0px',threshold:[.05,.2,.4,.6]});
 stops.forEach(section=>observer.observe(section));
}

if(!reducedMotion.matches&&window.matchMedia('(hover: hover) and (pointer: fine)').matches){
 document.querySelectorAll('.system-card,.platform-grid article').forEach(card=>{
  card.addEventListener('pointermove',event=>{
   const rect=card.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   const x=(event.clientX-rect.left)/rect.width;
   const y=(event.clientY-rect.top)/rect.height;
   card.style.setProperty('--tilt-x',((x-.5)*5.5).toFixed(2)+'deg');
   card.style.setProperty('--tilt-y',((.5-y)*5.5).toFixed(2)+'deg');
   card.style.setProperty('--spot-x',(x*100).toFixed(1)+'%');
   card.style.setProperty('--spot-y',(y*100).toFixed(1)+'%');
  },{passive:true});
  card.addEventListener('pointerleave',()=>{
   card.style.setProperty('--tilt-x','0deg');
   card.style.setProperty('--tilt-y','0deg');
   card.style.setProperty('--spot-x','50%');
   card.style.setProperty('--spot-y','0%');
  },{passive:true});
 });
}
})();
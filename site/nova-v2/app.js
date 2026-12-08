(()=>{'use strict';
const menu=document.getElementById('menuToggle');
const nav=document.getElementById('navigation');
const bar=document.getElementById('readProgress');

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
  window.addEventListener('resize',()=>{
    if(window.innerWidth>700)closeMenu();
  },{passive:true});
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
})();
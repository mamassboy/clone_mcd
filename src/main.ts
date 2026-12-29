import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BurgerStage } from './stage';
gsap.registerPlugin(ScrollTrigger);
const base=import.meta.env.BASE_URL;
const asset=(name:string)=>base+'assets/'+name;
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
<a class="skip" href="#experience">Lewati navigasi</a>
<header>
  <a class="brand" href="#experience" aria-label="McDonald's — konsep independen">McDonald’s</a>
  <button class="nav" data-open-menu>Menu</button>
  <div class="header-right">
    <div class="locale" aria-label="Bahasa"><button id="id" aria-pressed="true" lang="id">ID</button><button id="en" aria-pressed="false" lang="en">EN</button></div>
    <button class="tray" data-open-tray><img src="${asset('bag.svg')}" alt=""><span id="tray-count">Baki (0)</span></button>
  </div>
</header>
<main>
<section class="scroll-sequence" id="experience" aria-label="Pengalaman burger tiga dimensi">
  <div class="scene-sticky">
    <img class="packaging" src="${asset('red-packaging.svg')}" alt="">
    <img class="ring" src="${asset('print-ring.svg')}" alt="">
    <div class="copy">
      <p class="eyebrow" data-i="eyebrow">BURGER</p>
      <h1><span data-i="title1">Lapis demi</span> <em data-i="title2">lapis.</em></h1>
      <button class="primary" data-open-menu><span data-i="menu">Buka menu</span><img src="${asset('arrow.svg')}" alt=""></button>
    </div>
    <div class="scene">
      <img class="spark red" src="${asset('spark-red.svg')}" alt=""><img class="spark yellow" src="${asset('spark-yellow.svg')}" alt="">
      <div class="stage" id="stage" tabindex="0" role="button" aria-label="Burger 3D. Gulir atau tekan Enter untuk menjelajahi tujuh lapisan.">
        <img class="shadow" src="${asset('contact-shadow.svg')}" alt="">
        <div class="fallback"><img class="assembled" src="${asset('burger-assembled.webp')}" alt="Burger tujuh lapisan utuh"><img class="exploded" src="${asset('burger-exploded.webp')}" alt=""></div>
      </div>
      <div class="state-caption" id="state-caption"><strong data-i="state">Tujuh lapisan.</strong><button id="next-button" data-i="next">Lanjut ke kentang</button></div>
      <p class="gpu-note" hidden id="gpu-note">Mode ringan · pratinjau render</p>
    </div>
    <button class="scroll-control" id="scroll-control"><img src="${asset('mouse.svg')}" alt=""><span data-i="scroll">Gulir di atas burger</span><span class="progress" aria-hidden="true"><i></i></span></button>
    <span class="credit" data-i="credit">Konsep independen DC Technologies</span>
    <span class="sr-only" id="state-live" role="status" aria-live="polite"></span>
  </div>
</section>
<section class="next" id="next-product"><h2 data-i="nextHeading">Berikutnya, kentang.</h2><p data-i="nextCopy">Prototipe burger sudah bisa dijelajahi. French fries, ayam gulai, dan apple pie akan dibuat setelah kualitas burger disetujui.</p><button class="primary" data-back data-i="back">Kembali ke burger</button></section>
</main>
<dialog id="menu-dialog"><div class="dialog-top"><h2 data-i="menuTitle">Menu</h2><button class="close" aria-label="Tutup dialog" data-close>×</button></div><div class="menu-list">
  <div class="menu-item"><div><strong data-i="eyebrow">Burger</strong><small data-i="available">Prototipe 3D</small></div><button id="add-burger" data-i="add">Tambah</button></div>
  <div class="menu-item"><div><strong>French Fries</strong><small data-i="pending">Tahap berikutnya</small></div><button disabled>3D</button></div>
  <div class="menu-item"><div><strong>Ayam Gulai</strong><small data-i="pending">Tahap berikutnya</small></div><button disabled>3D</button></div>
  <div class="menu-item"><div><strong>Apple Pie</strong><small data-i="pending">Tahap berikutnya</small></div><button disabled>3D</button></div>
</div><p class="dialog-note" data-i="disclaimer">Demo konsep independen; bukan situs pemesanan resmi.</p></dialog>
<dialog id="tray-dialog"><div class="dialog-top"><h2 data-i="tray">Baki</h2><button class="close" aria-label="Tutup dialog" data-close>×</button></div><div id="tray-content"></div><p class="dialog-note" data-i="disclaimer">Demo konsep independen; bukan situs pemesanan resmi.</p></dialog>
`;
const tr={
 id:{eyebrow:'BURGER',title1:'Lapis demi',title2:'lapis.',menu:'Buka menu',scroll:'Gulir di atas burger',credit:'Konsep independen DC Technologies',next:'Lanjut ke kentang',nextHeading:'Berikutnya, kentang.',nextCopy:'Prototipe burger sudah bisa dijelajahi. French fries, ayam gulai, dan apple pie akan dibuat setelah kualitas burger disetujui.',back:'Kembali ke burger',menuTitle:'Menu',add:'Tambah',available:'Prototipe 3D',pending:'Tahap berikutnya',disclaimer:'Demo konsep independen; bukan situs pemesanan resmi.',tray:'Baki',empty:'Baki masih kosong.',remove:'Hapus',state:['Burger utuh','Tujuh lapisan.','Jadi satu.']},
 en:{eyebrow:'BURGER',title1:'Layer by',title2:'layer.',menu:'Open menu',scroll:'Scroll over the burger',credit:'Independent concept by DC Technologies',next:'Next: fries',nextHeading:'Next up, fries.',nextCopy:'Explore the burger prototype. French fries, ayam gulai and apple pie follow after the burger passes visual approval.',back:'Back to burger',menuTitle:'Menu',add:'Add',available:'3D prototype',pending:'Next stage',disclaimer:'Independent concept demo; not an official ordering site.',tray:'Tray',empty:'Your tray is empty.',remove:'Remove',state:['Assembled burger','Seven layers.','Together again.']}
} as const;
let lang:'id'|'en'='id',count=0,lastState=-1,progress=0;
const stageEl=document.getElementById('stage')!;
const live=document.getElementById('state-live')!;
const caption=document.getElementById('state-caption')!;
const control=document.getElementById('scroll-control')!;
const sceneSection=document.querySelector<HTMLElement>('.scroll-sequence')!;
const menu=document.getElementById('menu-dialog') as HTMLDialogElement,tray=document.getElementById('tray-dialog') as HTMLDialogElement;
let down:number|null=null,dragged=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const stage=new BurgerStage(stageEl,base+'models/burger.glb',reduced,()=>{document.getElementById('gpu-note')!.hidden=false;});
function renderState(p:number){
  progress=p;stage.setProgress(p);const st=p<.22?0:p<.78?1:2;
  stageEl.classList.toggle('is-exploded',p>.32&&p<.70);
  caption.classList.toggle('visible',p>.88);caption.classList.toggle('complete',p>.92);
  control.querySelector<HTMLElement>('i')!.style.width=`${14+86*p}%`;
  stageEl.querySelector<HTMLElement>('.shadow')!.style.opacity=String(.55*(1-Math.sin(p*Math.PI)*.75));
  if(st!==lastState){live.textContent=tr[lang].state[st];lastState=st;}
  caption.querySelector('strong')!.textContent=tr[lang].state[2];
  document.documentElement.dataset.burgerState=['assembled','exploded','reassembled'][st];
}
const trigger=ScrollTrigger.create({
  trigger:sceneSection,start:()=>`top top+=${document.querySelector('header')!.getBoundingClientRect().height}`,
  end:'bottom bottom',invalidateOnRefresh:true,onUpdate:self=>renderState(self.progress)
});
renderState(trigger.progress);
function jump(p:number){
  const start=trigger.start,end=trigger.end;
  window.scrollTo({top:start+(end-start)*p,behavior:reduced.matches?'instant':'smooth'});
}
function advance(){jump(progress<.34?.5:progress<.8?1:0)}
stageEl.addEventListener('click',()=>{if(!dragged)advance();dragged=false;});
stageEl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();advance()}else if(e.key==='ArrowDown'||e.key==='ArrowRight'){e.preventDefault();jump(Math.min(1,progress+.25))}else if(e.key==='ArrowUp'||e.key==='ArrowLeft'){e.preventDefault();jump(Math.max(0,progress-.25))}});
stageEl.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){down=e.clientY;dragged=false}});
stageEl.addEventListener('pointermove',e=>{if(down!==null&&Math.abs(e.clientY-down)>30){dragged=true}});
stageEl.addEventListener('pointerup',e=>{if(down!==null&&dragged){e.preventDefault();jump(Math.min(1,Math.max(0,progress+(down-e.clientY)/350)));}down=null;});
stageEl.addEventListener('pointercancel',()=>down=null);
control.addEventListener('click',advance);
document.getElementById('next-button')!.addEventListener('click',()=>document.getElementById('next-product')!.scrollIntoView({behavior:reduced.matches?'instant':'smooth'}));
document.querySelectorAll('[data-back]').forEach(el=>el.addEventListener('click',()=>jump(0)));
function trayText(){
  document.getElementById('tray-count')!.textContent=`${tr[lang].tray} (${count})`;
  const c=document.getElementById('tray-content')!;
  c.innerHTML=count?`<div class="menu-item"><div><strong>Burger × ${count}</strong><small>${tr[lang].available}</small></div><button id="remove">${tr[lang].remove}</button></div>`:`<p>${tr[lang].empty}</p>`;
  c.querySelector('button')?.addEventListener('click',()=>{count=Math.max(0,count-1);trayText()});
}
function setLanguage(l:'id'|'en'){
  lang=l;document.documentElement.lang=l;
  document.querySelectorAll<HTMLElement>('[data-i]').forEach(el=>{const key=el.dataset.i as keyof typeof tr.id;const t=tr[l][key];if(typeof t==='string')el.textContent=t});
  document.querySelectorAll('.locale button').forEach(b=>b.setAttribute('aria-pressed',String(b.id===l)));
  caption.querySelector('strong')!.textContent=tr[l].state[2];lastState=-1;renderState(progress);trayText();
  stageEl.setAttribute('aria-label',l==='id'?'Burger 3D. Gulir atau tekan Enter untuk menjelajahi tujuh lapisan.':'3D burger. Scroll or press Enter to explore the seven layers.');
}
document.getElementById('id')!.addEventListener('click',()=>setLanguage('id'));
document.getElementById('en')!.addEventListener('click',()=>setLanguage('en'));
document.querySelectorAll('[data-open-menu]').forEach(el=>el.addEventListener('click',()=>menu.showModal()));
document.querySelector('[data-open-tray]')!.addEventListener('click',()=>{trayText();tray.showModal()});
document.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click',()=>el.closest('dialog')?.close()));
document.getElementById('add-burger')!.addEventListener('click',()=>{count++;trayText();menu.close();tray.showModal()});
[menu,tray].forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
trayText();

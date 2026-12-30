import {products, channels, choices, slides, productCopy, validOffer} from './data.js'
import {makeStage, releaseModels} from './stage.js'

const find = (s,root=document)=>root.querySelector(s)
const all = s=>[...document.querySelectorAll(s)]
const hero=find('.hero')
const stage=makeStage(find('#hero-stage'))
const side=makeStage(find('#fries-stage'))
const heading=find('.hero .heading')
const nav=find('#nav')
const topbar=find('#topbar')
const toggle=find('.nav-toggle')
const thumbRow=find('.thumbnails')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let current=-1, main='burger'

for(const a of all('[data-link]')){
  const destination=channels[a.dataset.link]
  a.href=destination.href
  a.target='_blank'
  a.rel='noopener noreferrer'
}
const promoCopy=find('#promo p').textContent
function updatePromo(){
  const promo=validOffer(channels.offer) ? channels.offer : channels.promo
  find('#promo p').textContent=promo.terms ?? promoCopy
  find('#promo a').href=promo.href
  find('#promo a span').textContent=promo.label
}
// Also expire the offer if the page stays open over midnight in Jakarta.
let promoTimer
function schedulePromo(){
  clearTimeout(promoTimer)
  updatePromo()
  const day=86400000
  promoTimer=setTimeout(schedulePromo,day-(Date.now()+7*3600000)%day)
}
schedulePromo()
document.addEventListener('visibilitychange',updatePromo)
window.addEventListener('pageshow',event=>{if(event.persisted) schedulePromo()})
function menu(show,focus=false) {
  topbar.classList.toggle('expanded',show)
  toggle.setAttribute('aria-expanded',String(show))
  toggle.setAttribute('aria-label',show?'Tutup navigasi':'Buka navigasi')
  find('use',toggle).setAttribute('href',show?'#i-close':'#i-menu')
  if(show) find('a',nav).focus()
  else if(focus) toggle.focus()
}
toggle.onclick=()=>menu(!topbar.classList.contains('expanded'))
nav.onclick=()=>menu(false)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && topbar.classList.contains('expanded')) menu(false,true)
})
document.addEventListener('click',e=>{if(!toggle.contains(e.target) && !nav.contains(e.target))menu(false)})
topbar.addEventListener('focusout',e=>{if(!topbar.contains(e.relatedTarget)) menu(false)})
matchMedia('(max-width:760px)').addEventListener('change',()=>menu(false))

function animate(el,shift=0){
  el.getAnimations().forEach(a=>a.cancel())
  if(!reduce.matches) el.animate([{opacity:.12,transform:'translateY('+shift+'px)'},{opacity:1,transform:'none'}],
    {duration:390,easing:'cubic-bezier(.22,.7,.28,1)'})
}
function select(index,variant='burger',force=false) {
  index=(index+slides.length)%slides.length
  if(!force && index===current && main===variant) return
  const initial=current<0
  current=index
  main=variant
  const key=slides[current]
  const item=productCopy(key,main)
  document.body.dataset.product=key
  find('.category',heading).textContent=item.category
  all('h1 span').forEach((el,i)=>el.textContent=item.lines[i])
  find('.detail',hero).textContent=item.detail
  find('.count strong').textContent='0'+(index+1)
  find('.variant').hidden=key!=='meal'
  find('button.more',hero).hidden=key==='meal'
  find('a.more',hero).hidden=key!=='meal'
  all('[data-main]').forEach(b=>b.setAttribute('aria-pressed',String(main===b.dataset.main)))
  all('.thumbnails button').forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)))
  find('span',thumbRow).textContent=key==='meal'?'Burger saja':products.burger.label
  stage.select(key,main)
  if(!initial) {
    animate(heading,7)
    animate(find('.detail',hero),4)
    animate(find('.visual',hero),12)
  }
  updateHeader()
}
function featured(key,variant='burger'){
  select(slides.indexOf(key),variant,true)
  hero.focus({preventScroll:true})
  hero.scrollIntoView({block:'start'})
}
for (const [i,key] of slides.entries()) {
  const b=document.createElement('button')
  b.innerHTML='<img width="72" height="56" src="/media/'+key+'-small.webp" alt=""><span>'+products[key].label+'</span>'
  b.onclick=()=>select(i,key==='meal' && current===i?main:'burger')
  thumbRow.append(b)
}
find('.prev').onclick=()=>select(current-1)
find('.next').onclick=()=>select(current+1)
find('.hero button.more').onclick=()=>{
  const from=slides[current]
  select(3,from==='chicken'?'chicken':'burger')
  find('[data-main="'+main+'"]').focus({preventScroll:true})
}
all('[data-main]').forEach(b=>b.onclick=()=>select(3,b.dataset.main))
let down=null
function slideDirection(x,y){
  if(!down) return 0
  const dx=x-down[0],dy=y-down[1]
  if(Math.abs(dx)<=40 || Math.abs(dx)<=1.4*Math.abs(dy)) return 0
  return dx<0?1:-1
}
heading.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0) return
  down=[e.clientX,e.clientY]
  heading.setPointerCapture(e.pointerId)
})
// Consume horizontal swipes only. Otherwise a flick can suppress the next tap.
heading.addEventListener('touchmove',e=>{
  if(e.touches.length!==1){down=null;return}
  const touch=e.touches[0]
  if(e.cancelable && slideDirection(touch.clientX,touch.clientY)) e.preventDefault()
},{passive:false})
heading.addEventListener('pointercancel',()=>{down=null})
heading.addEventListener('pointerup',e=>{
  const step=slideDirection(e.clientX,e.clientY)
  if(step) select(current+step)
  down=null
})
find('#kentang .detail').textContent=products.fries.detail
find('#kentang .more').onclick=()=>featured('meal')
for(const key of choices){
  const b=document.createElement('button')
  const name=products[key].lines.join(' ')
  b.innerHTML='<img src="/media/'+key+'-mid.webp" loading="lazy" width="280" height="220" alt="">'+
    '<span>'+(key==='fries'?'Kentang goreng':name)+'<svg class="icon"><use href="#i-arrow"/></svg></span>'
  b.onclick=()=>{
    if(key==='fries') { const el=find('#kentang');el.focus({preventScroll:true});el.scrollIntoView() }
    else featured(key)
  }
  find('.choices').append(b)
}
function updateHeader(){
  topbar.classList.toggle('solid',window.scrollY>24)
}
window.addEventListener('scroll',updateHeader,{passive:true})
window.addEventListener('pagehide',event=>{
  clearTimeout(promoTimer)
  if(event.persisted) return
  stage.dispose()
  side.dispose()
  releaseModels()
})
select(0)
side.select('fries')

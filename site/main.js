import {products, channels, choices, slides, productCopy, validOffer, mains} from './data.js'
import {makeStage, releaseModels} from './stage.js'

const find = (s,root=document)=>root.querySelector(s)
const all = s=>[...document.querySelectorAll(s)]
const hero=find('.hero')
const stage=makeStage(find('#hero-stage'))
const features = {fries:makeStage(find('#fries-stage')),pie:makeStage(find('#pie-stage'))}
const heading=find('.hero .heading')
const nav=find('#nav')
const topbar=find('#topbar')
const toggle=find('.nav-toggle')
const thumbRow=find('.thumbnails')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const storageKey='mcd.paket.v1'
let current=-1
let selection={main:'burger',pie:false}
try {
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if(mains.includes(saved?.main) && typeof saved.pie==='boolean') {
    selection={main:saved.main,pie:saved.pie}
  }
} catch { /* Storage can be disabled in private browsing. */ }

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
  find('#promo a span').textContent=promo.label || channels.promo.label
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
matchMedia('(max-width:900px)').addEventListener('change',()=>menu(false))

function animate(el,shift=0){
  el.getAnimations().forEach(a=>a.cancel())
  if(!reduce.matches) el.animate([{opacity:.12,transform:'translateY('+shift+'px)'},{opacity:1,transform:'none'}],
    {duration:390,easing:'cubic-bezier(.22,.7,.28,1)'})
}

const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>'
function jump(id) {
  const el=document.getElementById(id)
  el.focus({preventScroll:true})
  el.scrollIntoView({block:'start'})
}
let noticeTimer
function notify(message) {
  const notice=find('#notice')
  clearTimeout(noticeTimer)
  notice.textContent=message
  noticeTimer=setTimeout(()=>{notice.textContent=''},3200)
}

// Wait until a section approaches the viewport, even on browsers that eagerly
// request lazy images several screens ahead.
function whenNear(element,load) {
  const observer=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting)) return
    observer.disconnect()
    load()
  },{rootMargin:'180px 0px'})
  observer.observe(element)
}

// All package views read the same main course and dessert preference.
let menuReady=false,summaryReady=false
function packageNames(){
  return [selection.main,'fries','cola',...(selection.pie?['pie']:[])].map(id=>products[id].name)
}
function packageArt(container,size,withPie=false) {
  const keys=selection.main==='burger'?['meal']:['fries','cola','chicken']
  if(withPie && selection.pie) keys.push('pie')
  container.replaceChildren(...keys.map(key=>{
    const image=new Image()
    image.className='pic-'+key
    image.alt=''
    if(size!=='small') image.loading='lazy'
    image.src=products[key].poster[size]
    return image
  }))
}
function syncPackage() {
  const {main,pie}=selection
  for(const b of all('[data-main]')) b.setAttribute('aria-pressed',String(b.dataset.main===main))
  for(const option of all('[name="main"]')) option.checked=option.value===main
  find('#dessert').checked=pie
  find('#manual').hidden=true
  resetCopy()
  const add=find('#add-pie')
  find('span',add).textContent=pie?'Lihat Paketmu':'Tambahkan ke Paket'
  find('use',add).setAttribute('href',pie?'#i-arrow':'#i-plus')
  if(summaryReady) packageArt(find('.summary .bundle'),'mid',true)
  if(menuReady) packageArt(find('.choices .bundle'),'mid')
  packageArt(find('.thumbnails .bundle'),'small')
  find('.summary ul').replaceChildren(...packageNames().map(name=>{
    const li=document.createElement('li')
    li.textContent=name
    return li
  }))
  if(slides[current]==='meal') renderMealCopy()
}
function updatePackage(changes) {
  const previous=selection
  selection={...selection,...changes}
  try {localStorage.setItem(storageKey,JSON.stringify(selection))} catch { /* Keep the in-memory selection. */ }
  syncPackage()
  if(slides[current]==='meal' && previous.main!==selection.main) {
    stage.select('meal',selection.main)
    animate(find('.visual',hero),10)
  }
}
function include(key) {
  if(mains.includes(key)) updatePackage({main:key})
  if(key==='pie') updatePackage({pie:true})
}
function renderMealCopy() {
  const product=productCopy('meal',selection.main)
  find('.category',heading).textContent=product.category
  find('.detail',hero).textContent=selection.pie ?
    products[selection.main].name+', kentang goreng, cola dingin, dan Hot Apple Pie.' : product.detail
}
for(const key of mains){
  const label=document.createElement('label')
  const product=products[key]
  label.innerHTML='<input type="radio" name="main" value="'+key+'"><img loading="lazy" src="'+
    product.poster.mid+'" width="160" height="112" alt=""><span>'+product.name+'</span>'
  find('input',label).onchange=()=>updatePackage({main:key})
  find('.main-options').append(label)
}
find('#dessert').onchange=e=>updatePackage({pie:e.target.checked})
find('#edit').onclick=()=>{
  find('[name="main"]:checked').focus({preventScroll:true})
  find('.options').scrollIntoView({block:'center'})
}
find('#add-pie').onclick=()=>{
  if(selection.pie) return jump('racik-paket')
  include('pie')
  notify('Hot Apple Pie ditambahkan ke paketmu.')
}
let copyVersion=0
function resetCopy() {
  copyVersion++
  find('#copy').disabled=false
}
find('#copy').onclick=async event=>{
  const version=++copyVersion
  event.currentTarget.disabled=true
  find('#notice').textContent=''
  const text='Paket pilihanku\n'+packageNames().map(name=>'• '+name).join('\n')
  find('#manual').hidden=true
  try {
    await navigator.clipboard.writeText(text)
    if(version===copyVersion) notify('Pilihanmu berhasil disalin.')
  } catch {
    if(version!==copyVersion) return
    const field=find('#manual textarea')
    field.value=text
    find('#manual').hidden=false
    field.focus()
    field.select()
  } finally {
    if(version===copyVersion) resetCopy()
  }
}

// Browsing slides never changes the saved meal. Only explicit actions do.
function select(index,force=false) {
  index=(index+slides.length)%slides.length
  if(!force && index===current) return
  const initial=current<0
  current=index
  const key=slides[current]
  const item=productCopy(key,selection.main)
  document.body.dataset.product=key
  const color=getComputedStyle(document.body).getPropertyValue('--base').trim()
  find('meta[name="theme-color"]').content=color
  find('.category',heading).textContent=item.category
  all('h1 span').forEach((el,i)=>el.textContent=item.lines[i])
  find('.detail',hero).textContent=item.detail
  if(key==='meal') renderMealCopy()
  find('.count strong').textContent=String(index+1).padStart(2,'0')
  find('.variant').hidden=key!=='meal'
  find('button.more',hero).hidden=key==='meal'
  find('a.more',hero).hidden=key!=='meal'
  all('.thumbnails button').forEach((b,i)=>{
    b.setAttribute('aria-pressed',String(index===i))
    if(i===0) b.setAttribute('aria-label',key==='meal'?'Burger saja':products.burger.name)
  })
  stage.select(key,selection.main)
  if(!initial) {
    animate(heading,7)
    animate(find('.detail',hero),4)
    animate(find('.visual',hero),12)
  }
  updateHeader()
}
function featured(key) {
  if(products[key].section) return jump(products[key].section)
  select(slides.indexOf(key),true)
  jump('beranda')
}
for (const [i,key] of slides.entries()) {
  const b=document.createElement('button')
  const product=products[key]
  b.setAttribute('aria-label',product.name)
  b.innerHTML=(key==='meal'?'<span class="bundle"></span>':'<img src="'+product.poster.small+'" alt="">')+
    '<span>'+product.label+'</span>'
  b.onclick=()=>select(i)
  thumbRow.append(b)
}
find('.prev').onclick=()=>select(current-1)
find('.next').onclick=()=>select(current+1)
hero.addEventListener('keydown',e=>{
  if(e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('.stage')) return
  if(!['ArrowRight','ArrowLeft'].includes(e.key)) return
  e.preventDefault()
  select(current+(e.key==='ArrowRight'?1:-1))
  if(thumbRow.contains(e.target)) thumbRow.children[current].focus({preventScroll:true})
  else if(!e.target.offsetWidth) hero.focus({preventScroll:true})
})
find('#mix-hero').onclick=()=>include(slides[current])
find('.hero button.more').onclick=()=>{
  include(slides[current])
  select(slides.indexOf('meal'))
  find('[data-main="'+selection.main+'"]').focus({preventScroll:true})
}
for(const b of all('[data-main]')) b.onclick=()=>updatePackage({main:b.dataset.main})

let down=null
function slideDirection(x,y){
  if(!down) return 0
  const dx=x-down[0],dy=y-down[1]
  if(Math.abs(dx)<=40 || Math.abs(dx)<=1.4*Math.abs(dy)) return 0
  return dx<0?1:-1
}
hero.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0 || e.target.closest('.stage,button,a')) return
  down=[e.clientX,e.clientY]
  hero.setPointerCapture(e.pointerId)
})
hero.addEventListener('touchmove',e=>{
  if(e.touches.length!==1){down=null;return}
  const touch=e.touches[0]
  if(e.cancelable && slideDirection(touch.clientX,touch.clientY)) e.preventDefault()
},{passive:false})
hero.addEventListener('pointercancel',()=>{down=null})
hero.addEventListener('pointerup',e=>{
  const step=slideDirection(e.clientX,e.clientY)
  if(step) select(current+step)
  down=null
})
find('#kentang .more').onclick=()=>featured('meal')
for(const [key,view] of Object.entries(features)){
  const section=document.getElementById(products[key].section)
  find('.detail',section).textContent=products[key].detail
  whenNear(section,()=>view.select(key))
}

const dialog=find('#product')
let selectedId,trigger
function showDetail(key,button) {
  selectedId=key
  trigger=button
  const product=productCopy(key,selection.main)
  const art=find('.detail-image')
  art.replaceChildren()
  if(key==='meal') {
    const bundle=document.createElement('div')
    bundle.className='bundle'
    bundle.role='img'
    bundle.setAttribute('aria-label',product.alt)
    art.append(bundle)
    packageArt(bundle,'mid')
  } else {
    const image=new Image()
    image.src=product.poster.detail || product.poster.src
    image.alt=product.alt
    art.append(image)
  }
  find('.category',dialog).textContent=product.filter
  find('#detail-name').textContent=product.name
  find('#detail-text').textContent=product.detail
  dialog.showModal()
}
function closeDetail() {
  dialog.close()
  trigger.focus({preventScroll:true})
}
find('.close',dialog).onclick=closeDetail
dialog.oncancel=e=>{e.preventDefault();closeDetail()}
dialog.onclick=e=>{
  const rect=dialog.getBoundingClientRect()
  if(e.target===dialog && (e.clientX<rect.left || e.clientX>rect.right ||
    e.clientY<rect.top || e.clientY>rect.bottom)) closeDetail()
}
dialog.onkeydown=e=>{
  if(e.key!=='Tab') return
  const buttons=dialog.querySelectorAll('button')
  const first=buttons[0],last=buttons[buttons.length-1]
  if(e.shiftKey && e.target===first || !e.shiftKey && e.target===last) {
    e.preventDefault()
    const next=e.shiftKey?last:first
    next.focus()
  }
}
find('#explore').onclick=()=>{closeDetail();featured(selectedId)}
find('#choose').onclick=()=>{
  closeDetail()
  include(selectedId)
  jump('racik-paket')
  if(['fries','cola'].includes(selectedId)) notify(products[selectedId].name+' sudah termasuk dalam paket.')
}

const search=find('.search input')
let category='Semua'
function filterMenu() {
  const query=search.value.trim().toLocaleLowerCase('id')
  let count=0
  for(const card of find('.choices').children) {
    const {name,label,filter}=products[card.dataset.key]
    const match=(category==='Semua'||category===filter) &&
      (name+' '+label).toLocaleLowerCase('id').includes(query)
    card.hidden=!match
    if(match) count++
  }
  for(const button of find('.filters').children) button.setAttribute('aria-pressed',String(button.textContent===category))
  find('#empty').hidden=count>0
}
for(const filter of new Set(['Semua',...choices.map(key=>products[key].filter)])){
  const button=document.createElement('button')
  button.textContent=filter
  button.onclick=()=>{category=filter;filterMenu()}
  find('.filters').append(button)
}
for(const key of choices) {
  const b=document.createElement('button')
  const {name}=products[key]
  b.dataset.key=key
  b.setAttribute('aria-haspopup','dialog')
  b.innerHTML=(key==='meal'?'<span class="bundle"></span>':'<img loading="lazy" alt="">')+
    '<span class="choice-label">'+name+icon('arrow')+'</span>'
  b.onclick=()=>showDetail(key,b)
  find('.choices').append(b)
}
whenNear(find('.choices'),()=>{
  menuReady=true
  for(const card of find('.choices').children) {
    const img=find('img',card)
    if(img) img.src=products[card.dataset.key].poster.mid
  }
  packageArt(find('.choices .bundle'),'mid')
})
whenNear(find('.summary'),()=>{
  summaryReady=true
  packageArt(find('.summary .bundle'),'mid',true)
})
search.oninput=filterMenu
find('#empty button').onclick=()=>{
  category='Semua'
  search.value=''
  filterMenu()
  search.focus()
}
function updateHeader(){
  topbar.classList.toggle('solid',window.scrollY>24)
}
window.addEventListener('scroll',updateHeader,{passive:true})
window.addEventListener('pagehide',event=>{
  clearTimeout(promoTimer)
  if(event.persisted) return
  stage.dispose()
  for(const view of Object.values(features)) view.dispose()
  releaseModels()
})
filterMenu()
syncPackage()
select(0)

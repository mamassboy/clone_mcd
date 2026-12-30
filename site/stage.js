import {bindGestures} from './gestures.js'
import {productCopy,products} from './data.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const connection = navigator.connection
const canvas=document.querySelector('.stage canvas')
let library, activeStage
function imageFor(key,air,alt,small=false,lazy=false) {
  const asset=products[key].poster
  const img = new Image(...(air?asset.expanded:asset.size))
  if(lazy) img.loading='lazy'
  img.alt=alt
  img.draggable=false
  img.className='pic-'+key
  if (!air) {
    img.sizes=small?'(max-width:760px) 45vw, 27vw':'(max-width:760px) 88vw, 50vw'
    img.srcset=asset.srcset
  }
  img.src=air?asset.air:asset.src
  return img
}

export function makeStage(slot) {
  const section=slot.closest('.showcase')
  const hint=section.querySelector('.instructions')
  const poster=slot.querySelector('.poster')
  const hero=slot.id==='hero-stage'
  let id,main,product,model,gestures,state
  let visible=false, primary=false, started=false, version=0, frame=0, open=false
  const canAnimate=()=>!reduced.matches && !connection?.saveData && !!window.WebGL2RenderingContext
  let enabled=canAnimate()
  const hintId=slot.id+'-guide'
  const gesture=matchMedia('(pointer: coarse)').matches?'Usap':'Gulir'
  hint.innerHTML='<button type="button" aria-expanded="false" aria-controls="'+hintId+'">'+
    '<svg class="icon"><use href="#i-rotate"/></svg><span>'+
    gesture+' ↑ untuk buka · Tahan untuk putar</span></button>'+
    '<div id="'+hintId+'" hidden><strong>Coba gerakkan produknya</strong><p>Gulir atau usap ke atas untuk membuka, ke bawah untuk menyatukan. Geser mendatar untuk memutar. Klik atau ketuk dua kali untuk kembali ke awal.</p><p>Gunakan tombol panah, lalu Home atau Esc untuk kembali.</p></div>'
  hint.hidden=true
  const tip=hint.querySelector('button'), guide=hint.querySelector('div')
  function closeTip(){guide.hidden=true;tip.setAttribute('aria-expanded','false')}
  tip.onclick=()=>{guide.hidden=!guide.hidden;tip.setAttribute('aria-expanded',String(!guide.hidden))}
  const outside=e=>{if(!hint.contains(e.target)) closeTip()}
  const escape=e=>{if(e.key==='Escape' && !guide.hidden) {closeTip();tip.focus()}}
  document.addEventListener('click',outside)
  document.addEventListener('keydown',escape)
  hint.onfocusout=e=>{if(!hint.contains(e.relatedTarget)) closeTip()}

  function bindControls(){
    gestures?.dispose()
    const hasClip=product.clip || (id==='meal' && products[main].clip)
    const duration=id==='pie' ? 1450 : hasClip ? 740 : 370
    gestures=bindGestures(slot,pose=>{
      state=pose
      if(Boolean(pose.target)!==open){
        open=Boolean(pose.target)
        slot.classList.toggle('expanded',open)
        if(!model) showPoster()
      }
      invalidate()
    },{rotatable:!!model,expanded:open,duration})
    slot.setAttribute('role','application')
    slot.setAttribute('aria-label',product.alt+'. '+slot.getAttribute('aria-label'))
    poster.setAttribute('aria-hidden','true')
  }
  function showPoster(){
    poster.classList.toggle('assembled',id==='meal' && (open || main==='chicken'))
    if(poster.classList.contains('assembled')){
      poster.replaceChildren(...['fries','cola',main].map(k=>imageFor(k,open,'',true)))
      poster.setAttribute('role','img')
      poster.setAttribute('aria-label',product.alt)
    } else {
      poster.removeAttribute('role')
      poster.removeAttribute('aria-label')
      const initial=poster.querySelector('img')
      if(!open && initial?.getAttribute('src')===product.poster.src && poster.childElementCount===1){
        initial.className='pic-'+id
        initial.alt=product.alt
      }else poster.replaceChildren(imageFor(id,open,product.alt,false,!hero && !visible))
    }
    slot.style.removeProperty('--contact')
    slot.style.removeProperty('--spread')
    slot.dataset.mode='poster'
  }
  // The focused or visible stage owns the single WebGL canvas. Keep the other
  // stage interactive on its poster while both sections share the viewport.
  const stage={park}
  function park(restore=true){
    if(activeStage!==stage) return
    activeStage=null
    canvas.hidden=true
    gestures?.stop()
    if(restore) showPoster()
  }
  function activate(){
    if(!model || !visible || activeStage===stage) return
    activeStage?.park()
    activeStage=stage
    if(canvas.parentElement!==slot) slot.append(canvas)
    canvas.hidden=false
    invalidate()
  }
  function release(){
    park(false)
    gestures?.dispose()
    model?.dispose()
    gestures=model=null
    cancelAnimationFrame(frame)
    frame=0
    hint.hidden=true
    slot.removeAttribute('role')
    poster.removeAttribute('aria-hidden')
    closeTip()
  }
  function fallback(){
    release()
    slot.classList.remove('interactive')
    showPoster()
    bindControls()
  }
  function paint(){
    frame=0
    if(!visible || document.hidden || !model || activeStage!==stage) return
    try {
      if(model.draw(state)) slot.dataset.mode='3d'
    } catch { fallback() }
  }
  function invalidate(){
    if(visible && !frame && model && activeStage===stage) frame=requestAnimationFrame(paint)
  }
  async function start(){
    if(started || !id || !enabled || document.hidden || !visible) return
    started=true
    const current=version
    try {
      library=await import('./model.js')
      if(current!==version) return
      library.init(canvas)
      const result=await library.modelFor(id,main)
      if(current!==version) return result.dispose()
      model=result
      bindControls()
      hint.hidden=false
      if(!activeStage || primary || slot.matches(':focus, :hover')) activate()
    } catch { if(current===version) fallback() }
  }
  function select(key,variant='burger',expanded=false){
    version++
    release()
    id=key
    main=variant
    product=productCopy(id,main)
    open=expanded
    slot.classList.toggle('expanded',open)
    started=false
    slot.classList.toggle('interactive',enabled)
    slot.dataset.item=key
    showPoster()
    bindControls()
    start()
  }
  const interactions=['focus','pointerdown','wheel','keydown']
  for(const type of interactions) slot.addEventListener(type,activate,{passive:true})
  const observe=new IntersectionObserver(entries=>{
    const entry=entries.at(-1)
    visible=entry.isIntersecting
    primary=entry.intersectionRatio>=.55
    if(visible){
      start()
      if(!activeStage || primary) activate()
    } else {
      if(started && !model) { version++; started=false }
      park()
    }
  },{threshold:[0,.55]})
  const resize=new ResizeObserver(invalidate)
  observe.observe(slot)
  resize.observe(slot)
  function refresh(){
    if(enabled===canAnimate()) return
    enabled=canAnimate()
    if(id) select(id,main,open)
  }
  const lost=()=>{if(model)fallback()}
  canvas.addEventListener('webglcontextlost',lost)
  reduced.addEventListener('change',refresh)
  connection?.addEventListener('change',refresh)
  function visibility(){
    if(!document.hidden) {start();invalidate()}
  }
  document.addEventListener('visibilitychange',visibility)
  return {select, dispose(){
    version++
    release()
    observe.disconnect()
    resize.disconnect()
    for(const type of interactions) slot.removeEventListener(type,activate)
    canvas.removeEventListener('webglcontextlost',lost)
    tip.onclick=hint.onfocusout=null
    document.removeEventListener('click',outside)
    document.removeEventListener('keydown',escape)
    document.removeEventListener('visibilitychange',visibility)
    reduced.removeEventListener('change',refresh)
    connection?.removeEventListener('change',refresh)
  }}
}
export function releaseModels(){library?.disposeAll()}

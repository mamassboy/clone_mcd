import {bindGestures} from './gestures.js'
import {productCopy} from './data.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const connection = navigator.connection
const dims = {burger:[1280,966],chicken:[1280,1042],fries:[1064,1160],cola:[424,1160],meal:[1280,960]}
const expandedDims = {burger:[421,1160],chicken:[1245,1160],fries:[968,1160],cola:[609,1160]}
const canvas=document.querySelector('.stage canvas')
let library, activeStage
function imageFor(key,air,alt,small=false) {
  const img = new Image(...(air?expandedDims:dims)[key])
  img.alt=alt
  img.draggable=false
  img.className='pic-'+key
  const base='/media/'+key
  if (!air) {
    img.sizes=small?'(max-width:760px) 45vw, 27vw':'(max-width:760px) 88vw, 50vw'
    const midWidth=({fries:587,cola:234})[key] || 680
    img.srcset=base+'-mid.webp '+midWidth+'w, '+base+'.webp '+dims[key][0]+'w'
  }
  img.src=base+(air?'-air':'')+'.webp'
  return img
}

export function makeStage(slot) {
  const section=slot.closest('.showcase')
  const button=section.querySelector('.action')
  const hint=section.querySelector('.instructions')
  const poster=slot.querySelector('.poster')
  const fries=slot.id==='fries-stage'
  let id,main,product,model,gestures,state
  let visible=false, primary=false, started=false, version=0, frame=0, open=false
  const canAnimate=()=>!reduced.matches && !connection?.saveData && !!window.WebGL2RenderingContext
  let enabled=canAnimate()
  const hintId=slot.id+'-guide'
  hint.innerHTML='<button type="button" aria-expanded="false" aria-controls="'+hintId+'">'+
    '<svg class="icon"><use href="#i-rotate"/></svg><span>'+
    (matchMedia('(pointer: coarse)').matches?'Tekan lama untuk memutar':'Tahan untuk memutar')+'</span></button>'+
    '<div id="'+hintId+'" hidden><strong>Kontrol 3D</strong><p>Gulir atau usap ke atas untuk membuka, ke bawah untuk menyatukan. Geser mendatar untuk memutar. Klik atau ketuk dua kali untuk kembali ke awal.</p><p>Keyboard: gunakan tombol panah, lalu Home atau Esc untuk kembali.</p></div>'
  hint.hidden=true
  const tip=hint.querySelector('button'), guide=hint.querySelector('div')
  function closeTip(){guide.hidden=true;tip.setAttribute('aria-expanded','false')}
  tip.onclick=()=>{guide.hidden=!guide.hidden;tip.setAttribute('aria-expanded',String(!guide.hidden))}
  const outside=e=>{if(!hint.contains(e.target)) closeTip()}
  const escape=e=>{if(e.key==='Escape' && !guide.hidden) {closeTip();tip.focus()}}
  document.addEventListener('click',outside)
  document.addEventListener('keydown',escape)
  hint.onfocusout=e=>{if(!hint.contains(e.relatedTarget)) closeTip()}

  function setOpen(value) {
    open=!!value
    button.setAttribute('aria-pressed',String(open))
    button.querySelector('span').textContent=product.action[Number(open)]
    slot.classList.toggle('expanded',open)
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
      if(!open && initial?.getAttribute('src')==='/media/'+id+'.webp' && poster.childElementCount===1){
        initial.className='pic-'+id
        initial.alt=product.alt
      }else poster.replaceChildren(imageFor(id,open,product.alt))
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
    if(started || !id || !enabled) return
    started=true
    const current=version
    try {
      library=await import('./model.js')
      if(current!==version) return
      library.init(canvas)
      const result=await library.modelFor(id,main)
      if(current!==version) return result.dispose()
      model=result
      const queued=open
      gestures=bindGestures(slot,pose=>{
        state=pose
        if(Boolean(pose.target)!==open) setOpen(pose.target)
        invalidate()
      })
      slot.setAttribute('role','application')
      slot.setAttribute('aria-label',product.alt+'. '+slot.getAttribute('aria-label'))
      poster.setAttribute('aria-hidden','true')
      hint.hidden=false
      if(queued) gestures.open(true)
      if(!activeStage || primary || slot.matches(':focus, :hover')) activate()
      if(id==='burger') library.prepareSides()
    } catch { if(current===version) fallback() }
  }
  function select(key,variant='burger',expanded=false){
    version++
    release()
    id=key
    main=variant
    product=productCopy(id,main)
    setOpen(expanded)
    started=false
    slot.classList.toggle('interactive',enabled)
    slot.dataset.item=key
    showPoster()
    if(!fries || visible) start()
  }
  button.onclick=()=>{
    if(gestures) {
      activate()
      if(open) gestures.close()
      else gestures.open()
    } else {
      setOpen(!open)
      showPoster()
    }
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
    } else park()
  },{threshold:[0,.55]})
  const resize=new ResizeObserver(invalidate)
  observe.observe(slot)
  resize.observe(slot)
  function refresh(){
    if(enabled===canAnimate()) return
    enabled=canAnimate()
    select(id,main,open)
  }
  const lost=()=>{if(model)fallback()}
  canvas.addEventListener('webglcontextlost',lost)
  reduced.addEventListener('change',refresh)
  connection?.addEventListener('change',refresh)
  document.addEventListener('visibilitychange',invalidate)
  return {select, dispose(){
    version++
    release()
    observe.disconnect()
    resize.disconnect()
    for(const type of interactions) slot.removeEventListener(type,activate)
    canvas.removeEventListener('webglcontextlost',lost)
    button.onclick=tip.onclick=hint.onfocusout=null
    document.removeEventListener('click',outside)
    document.removeEventListener('keydown',escape)
    document.removeEventListener('visibilitychange',invalidate)
    reduced.removeEventListener('change',refresh)
    connection?.removeEventListener('change',refresh)
  }}
}
export function releaseModels(){library?.disposeAll()}

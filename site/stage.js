import {bindGestures} from './gestures.js'
import {productCopy} from './data.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const connection = navigator.connection
const dims = {burger:[1490,1125],chicken:[1450,1180],fries:[1302,1420],cola:[669,1832],meal:[2048,1536]}
let library
const dimensions = key=>dims[key].map(n=>n).join('/')
function imageFor(key,air,alt,small=false) {
  const img = new Image(...dims[key])
  img.alt=alt
  img.draggable=false
  img.className='pic-'+key
  img.style.aspectRatio=dimensions(key)
  const base='/media/'+key
  if (!air && key!=='cola') {
    img.sizes=small?'(max-width:760px) 45vw, 27vw':'(max-width:760px) 88vw, 50vw'
    img.srcset=base+'-mid.webp 680w, '+base+'.webp 1280w'
  }
  img.src=base+(air?'-air':'')+'.webp'
  return img
}

export function makeStage(slot) {
  const section=slot.closest('.showcase')
  const button=section.querySelector('.action')
  const hint=section.querySelector('.instructions')
  const canvas=slot.querySelector('canvas')
  const poster=slot.querySelector('.poster')
  const fries=slot.id==='fries-stage'
  let id,main,product,model,gestures,state
  let visible=false, started=false, loading=false, entered=false, version=0, frame=0
  let open=false, touched=false
  const canAnimate=()=>!reduced.matches && !connection?.saveData && !!window.WebGL2RenderingContext
  const hintId=slot.id+'-guide'
  hint.innerHTML='<button type="button" aria-expanded="false" aria-controls="'+hintId+'">'+
    '<svg class="icon"><use href="#i-rotate"/></svg><span>Tahan untuk memutar</span></button>'+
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
      poster.replaceChildren(imageFor(id,open,product.alt))
    }
    slot.style.removeProperty('--contact')
    slot.style.removeProperty('--spread')
    poster.hidden=false
    canvas.hidden=true
    hint.hidden=true
  }
  function release(){
    cancelAnimationFrame(frame)
    frame=0
    gestures?.dispose()
    model?.dispose()
    gestures=model=null
    closeTip()
    loading=false
  }
  function fallback(){
    release()
    slot.dataset.mode='poster'
    showPoster()
    button.hidden=false
  }
  function paint(){
    frame=0
    if(!visible || document.hidden || !model) return
    try {
      model.draw(canvas,state)
      if(!poster.hidden) {
        poster.hidden=true
        hint.hidden=false
        slot.dataset.mode='3d'
        button.hidden=false
      }
    } catch { fallback() }
  }
  function invalidate(){
    if(visible && !frame && model) frame=requestAnimationFrame(paint)
  }
  function enter(){
    if(fries && !entered && !touched && visible && model && slot.dataset.half==='true') {
      entered=true
      gestures.open()
    }
  }
  async function start(){
    if(started || !id) return
    started=true
    showPoster()
    if(!canAnimate()) return fallback()
    const current=version
    loading=true
    try {
      library=await import('./model.js')
      if(current!==version) return
      const result=await library.modelFor(id,main)
      if(current!==version) return result.dispose()
      loading=false
      model=result
      canvas.hidden=false
      gestures=bindGestures(canvas,pose=>{
        state=pose
        if(Boolean(pose.target)!==open) setOpen(pose.target)
        if(pose.target || pose.yaw || pose.spinning) touched=true
        invalidate()
      })
      canvas.setAttribute('role','application')
      canvas.setAttribute('aria-label',product.alt+'. '+canvas.getAttribute('aria-label'))
      if(queued) gestures.open(true)
      paint()
      enter()
    } catch { if(current===version) fallback() }
  }
  let queued=false
  function select(key,variant='burger'){
    version++
    release()
    id=key
    main=variant
    product=productCopy(id,main)
    setOpen(false)
    touched=queued=started=false
    slot.dataset.mode='loading'
    slot.dataset.item=key
    if(!fries || visible) start()
    else showPoster()
  }
  button.onclick=()=>{
    touched=true
    if(gestures) {
      if(open) gestures.close()
      else gestures.open()
    } else {
      setOpen(!open)
      if(loading) queued=open
      showPoster()
    }
  }
  const observe=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    slot.dataset.half=String(entry.intersectionRatio>=.47)
    if(visible){ start();invalidate();enter() }
    else gestures?.stop()
  },{threshold:[0,.47]})
  const resize=new ResizeObserver(invalidate)
  observe.observe(slot)
  resize.observe(slot)
  const refresh=()=>select(id,main)
  reduced.addEventListener('change',refresh)
  connection?.addEventListener('change',refresh)
  document.addEventListener('visibilitychange',invalidate)
  return {select, dispose(){
    version++
    release()
    observe.disconnect()
    resize.disconnect()
    document.removeEventListener('click',outside)
    document.removeEventListener('keydown',escape)
    document.removeEventListener('visibilitychange',invalidate)
    reduced.removeEventListener('change',refresh)
    connection?.removeEventListener('change',refresh)
  }}
}
export function releaseModels(){library?.disposeAll()}

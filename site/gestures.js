// The canvas owns just the gestures that change a pose. Page scrolling stays native elsewhere.
export function bindGestures(canvas, onChange, {rotatable=true,expanded=false,duration=370}={}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const cleanup = []
  const on = (el, name, fn, opts) => {
    el.addEventListener(name, fn, opts)
    cleanup.push(() => el.removeEventListener(name, fn, opts))
  }
  const style = canvas.getAttribute('style')
  const original = ['tabindex','aria-label','aria-keyshortcuts'].map(k=>[k,canvas.getAttribute(k)])
  canvas.tabIndex = 0
  const guide='Gulir, usap, atau tekan panah ke atas untuk membuka dan ke bawah untuk menyatukan.'
  canvas.setAttribute('aria-label',rotatable?guide+' Tahan untuk memutar. Klik dua kali atau tekan Home untuk reset.':guide)
  canvas.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown Home Escape'+(rotatable?' ArrowLeft ArrowRight Space':''))
  const cursor=rotatable?'grab':'auto'
  Object.assign(canvas.style,{touchAction:'pan-y pinch-zoom',cursor,userSelect:'none',webkitTouchCallout:'none',webkitUserSelect:'none'})
  let p=Number(expanded), goal=p, yaw=0, transition=null, frame=0, press=null, lastTap=null
  let hold=0, spinning=false, stamp=0, keySpin=false
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
  function publish(){
    const state={progress:p, target:goal, yaw, spinning, dragging:!!press?.drag}
    canvas.dataset.pose=p.toFixed(4)
    canvas.dataset.yaw=yaw.toFixed(5)
    canvas.dataset.spinning=String(spinning)
    canvas.dataset.target=String(goal)
    onChange(state)
  }
  const request=()=>{ if (!frame) frame=requestAnimationFrame(tick) }
  function tick(time) {
    frame=0
    if (transition) {
      const a=transition
      const t=Math.max(0,Math.min(1,(time-a.time)/a.duration))
      const eased=a.duration>500 ? t*t*(3-2*t) : 1-(1-t)**3
      p=a.from+(goal-a.from)*eased
      if(a.reset)yaw=a.angle*(1-eased)
      if(t>=1){p=goal;if(a.reset)yaw=0;transition=null}
    }
    if(spinning){
      yaw=wrap(yaw+Math.min(.085,Math.max(0,(time-stamp)/1000))*1.15)
      stamp=time
    }
    publish()
    if(spinning||transition)request()
  }
  function turnOn(){
    if (transition?.reset) transition.reset=false
    lastTap=null
    spinning=true;stamp=performance.now();publish();request()
  }
  function stop(){
    clearTimeout(hold)
    const prior=press
    press=null;spinning=false;keySpin=false;canvas.style.cursor=cursor
    if(prior?.kind==='pointer'&&canvas.hasPointerCapture(prior.id))canvas.releasePointerCapture(prior.id)
    if(prior?.drag||canvas.dataset.spinning==='true')publish()
  }
  function pose(destination,reset=false,instant=false) {
    const next=destination?1:0
    if(!reset&&goal===next)return false
    goal=next
    if(!rotatable||reduce.matches||instant){
      transition=null;p=goal;if(reset)yaw=0;publish()
    } else {
      const travel=Math.max(240,duration*Math.abs(goal-p))
      transition={from:p,time:performance.now(),duration:reset?Math.max(300,travel*.65):travel,angle:wrap(yaw),reset}
      publish()
      request()
    }
    return true
  }
  function clear(instant=false){
    stop();lastTap=null
    pose(0,true,instant)
  }
  on(canvas,'wheel',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
    // Consume only a change of target. Further scrolling belongs to the page.
    if(pose(e.deltaY<0) && e.cancelable)e.preventDefault()
  },{passive:false})
  function down(kind,id,x,y,at) {
    stop()
    press={id,kind,x,y,at,drag:false,swipe:false,consumed:false,firstYaw:yaw}
    if(!rotatable)return
    canvas.style.cursor='grabbing'
    hold=setTimeout(()=>{if(press&&!press.drag&&!press.swipe)turnOn()},185)
  }
  function move(x,y,e){
    const start=press
    if(!start)return
    if(start.kind==='touch' && spinning){
      if(e.cancelable)e.preventDefault()
      return
    }
    const dx=x-start.x,dy=y-start.y
    if(!start.drag&&!start.swipe&&Math.max(Math.abs(dx),Math.abs(dy))>6){
      clearTimeout(hold)
      if(Math.abs(dx)>Math.abs(dy)){
        if(!rotatable){stop();return}
        if(transition?.reset)transition.reset=false
        start.drag=true;start.firstYaw=yaw
      } else if(start.kind==='touch'){
        start.swipe=true
        start.consumed=pose(dy<0)
      } else return
      spinning=false
    }
    if(start.drag){
      yaw=wrap(start.firstYaw+dx*2*Math.PI/Math.min(700,Math.max(200,canvas.clientWidth)))
      publish()
    }
    if(start.kind==='touch' && (start.drag||start.consumed) && e.cancelable)e.preventDefault()
  }
  on(canvas,'pointerdown',e=>{
    if(!rotatable||e.pointerType==='touch'||e.button!==0||!e.isPrimary)return
    down('pointer',e.pointerId,e.clientX,e.clientY,e.timeStamp)
    canvas.setPointerCapture(e.pointerId)
  })
  on(canvas,'pointermove',e=>{
    if(press?.kind!=='pointer'||press.id!==e.pointerId)return
    if((e.buttons&1)===0)stop()
    else move(e.clientX,e.clientY,e)
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']) on(canvas,type,e=>{
    if(press?.kind==='pointer'&&e.pointerId===press.id)stop()
  })
  on(canvas,'dblclick',e=>{if(e.button===0){e.preventDefault();clear()}})
  on(canvas,'touchstart',e=>{
    if(e.touches.length!==1){stop();lastTap=null;return}
    const t=e.touches[0]
    down('touch',t.identifier,t.clientX,t.clientY,e.timeStamp)
  },{passive:true})
  on(canvas,'touchmove',e=>{
    if(press?.kind!=='touch'||e.touches.length!==1)return
    const t=e.touches[0]
    if(t.identifier===press.id)move(t.clientX,t.clientY,e)
  },{passive:false})
  on(canvas,'touchend',e=>{
    if(press?.kind!=='touch')return
    const start=press,now=e.timeStamp,t=e.changedTouches[0]
    if(!start.drag&&!start.swipe&&!spinning&&Math.abs(t.clientY-start.y)>16)pose(t.clientY<start.y)
    const tap=!start.drag&&!start.swipe&&!spinning&&now-start.at<225&&Math.hypot(t.clientX-start.x,t.clientY-start.y)<12
    if((tap||start.drag||start.consumed||spinning)&&e.cancelable)e.preventDefault()
    stop()
    if(tap){
      if(lastTap&&now-lastTap.at<330&&Math.hypot(start.x-lastTap.x,start.y-lastTap.y)<34)clear()
      else lastTap={x:start.x,y:start.y,at:now}
    }else lastTap=null
  },{passive:false})
  on(canvas,'touchcancel',()=>{stop();lastTap=null})
  on(canvas,'contextmenu',e=>{if(press?.kind==='touch')e.preventDefault()})
  on(canvas,'keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    switch(e.key){
      case 'ArrowUp':pose(1);break
      case 'ArrowDown':pose(0);break
      case 'ArrowLeft':case 'ArrowRight':
        if(!rotatable)return
        if(transition)transition.reset=false
        yaw=wrap(yaw+(e.key==='ArrowLeft'?-1:1)*Math.PI/12);publish();break
      case ' ':if(!rotatable)return;if(!e.repeat){stop();keySpin=true;turnOn()}break
      case 'Home':case 'Escape':clear();break
      default:return
    }
    e.preventDefault()
  })
  on(window,'keyup',e=>{if(e.key===' '&&keySpin)stop()})
  function interrupt(){stop();lastTap=null}
  on(canvas,'blur',interrupt)
  on(window,'blur',interrupt)
  on(document,'visibilitychange',()=>{
    if(document.hidden) {
      interrupt()
      cancelAnimationFrame(frame)
      frame=0
    } else if(transition) request()
  })
  publish()
  return {
    open:(instant=false)=>pose(1,false,instant),close:()=>pose(0),reset:clear,stop:interrupt,
    dispose(){
      interrupt()
      cleanup.splice(0).forEach(fn=>fn());clearTimeout(hold);cancelAnimationFrame(frame)
      press=null
      // Keep width and height managed by the renderer.
      for(const k of ['cursor','touch-action','user-select','-webkit-touch-callout','-webkit-user-select'])canvas.style.removeProperty(k)
      if(style){const el=document.createElement('div');el.setAttribute('style',style)
        for(const k of ['cursor','touch-action','user-select','-webkit-touch-callout','-webkit-user-select'])if(el.style.getPropertyValue(k))canvas.style.setProperty(k,el.style.getPropertyValue(k))}
      for(const [k,v] of original)if(v===null)canvas.removeAttribute(k);else canvas.setAttribute(k,v)
      for(const key of ['pose','target','spinning','yaw'])delete canvas.dataset[key]
    }
  }
}

const assert=require('node:assert/strict')
const {mkdirSync}=require('node:fs')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {chromium}=require('playwright-core')

const output='.work/gestur'
const hero='#hero-stage'
const sizes=[[1366,768],[320,568],[360,800],[390,844],[760,990],[761,990],
  [768,1024],[844,390],[970,720],[1024,768],[1440,900],[1920,1080]]
const ready=(page,selector=hero)=>page.waitForSelector(selector+'[data-mode="3d"] canvas')
const pose=(page,n,slot=hero)=>page.waitForFunction(({slot,n})=>{
  const el=document.querySelector(slot)
  return Number(el.dataset.pose)===n && Number(el.querySelector('canvas')?.dataset.drawn)===n
},{slot,n})

async function layouts(page,url) {
  await page.addInitScript(()=>{
    window.metrics={lcp:0,cls:0}
    new PerformanceObserver(list=>{
      for(const e of list.getEntries()) window.metrics.lcp=e.startTime
    }).observe({type:'largest-contentful-paint',buffered:true})
    new PerformanceObserver(list=>{
      for(const e of list.getEntries()) if(!e.hadRecentInput) window.metrics.cls+=e.value
    }).observe({type:'layout-shift',buffered:true})
  })
  await page.goto(url)
  await ready(page)
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(550)
  console.log('1366×768, LCP (ms) / CLS',await page.evaluate(()=>window.metrics))
  assert.equal(await page.locator('h1').count(),1)
  assert.equal(await page.locator('canvas').count(),1)
  assert.equal(await page.locator('.actions .action').count(),0)
  const issues=[]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>{
      const c=document.querySelector('canvas')
      return Math.abs(c.width-c.clientWidth)<2 && Math.abs(c.height-c.clientHeight)<2
    })
    const errors=await page.evaluate(()=>{
      const failures=[]
      if(document.documentElement.scrollWidth>innerWidth) failures.push('overflow')
      for(const e of document.querySelectorAll('button,a:not(.skip),h1,h2,.detail')){
        const r=e.getBoundingClientRect()
        if(!r.width) continue
        if(r.x<-.5 || r.right>innerWidth+.5 || r.height<43.9 && e.matches('a,button'))
          failures.push(e.innerText||e.className)
      }
      if(document.querySelector('h1').getBoundingClientRect().top<document.querySelector('header').offsetHeight)
        failures.push('judul tertutup')
      for(const e of document.querySelectorAll('img:not([loading=lazy])')){
        if(!e.complete || !e.naturalWidth) failures.push(e.src)
      }
      return failures
    })
    if(errors.length) issues.push({width,errors})
    if([320,390,768,844,1366,1440].includes(width)) {
      await page.screenshot({path:output+'/'+width+'x'+height+'.png'})
    }
  }
  console.log('Ukuran layar',sizes.map(s=>s.join('×')).join(', '))
  assert.deepEqual(issues,[])
}

async function exerciseModel(page,id){
  const stage=page.locator(hero)
  await ready(page)
  await page.waitForTimeout(430)
  if(id==='meal') await page.screenshot({path:output+'/meal.png'})
  const box=await stage.boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  const yaw=async()=>Number(await stage.getAttribute('data-yaw'))
  const wheel=async delta=>{
    await page.mouse.move(x,y)
    await page.mouse.wheel(0,delta)
  }
  await page.mouse.click(x,y)
  assert.equal(await yaw(),0)
  await wheel(-100)
  await pose(page,1)
  assert.equal(await stage.getAttribute('data-target'),'1')
  await page.screenshot({path:output+'/'+id+'-open.png'})
  await page.mouse.down()
  await page.waitForSelector(hero+'[data-spinning="true"]')
  await page.waitForFunction(()=>Number(document.querySelector('#hero-stage').dataset.yaw)>0)
  await page.mouse.up()
  const angle=await yaw()
  await wheel(100)
  await pose(page,0)
  assert.equal(await yaw(),angle)
  await wheel(-100)
  await page.waitForSelector(hero+'[data-target="1"]')
  await wheel(100)
  await pose(page,0)
  assert.equal(await yaw(),angle)
  await page.mouse.down()
  await page.mouse.move(box.x-15,y,{steps:5})
  await page.mouse.up()
  assert.notEqual(await yaw(),angle)
  assert.equal(await stage.getAttribute('data-spinning'),'false')
  await page.mouse.dblclick(x,y)
  await page.waitForSelector(hero+'[data-yaw="0.00000"]')
  await pose(page,0)
  assert.equal(await stage.getAttribute('data-item'),id)
  assert.equal(await page.evaluate(()=>scrollY),0)
  await stage.press('ArrowRight')
  const rotated=await yaw()
  assert.ok(rotated>0)
  await stage.press('ArrowUp')
  await pose(page,1)
  await stage.press('ArrowDown')
  await pose(page,0)
  assert.equal(await yaw(),rotated)
  await stage.press('Home')
  await page.waitForSelector(hero+'[data-yaw="0.00000"]')
  assert.ok(await stage.evaluate(el=>el.dispatchEvent(new WheelEvent('wheel',{ctrlKey:true,deltaY:-20,cancelable:true}))))
  assert.ok(await stage.evaluate(el=>el.dispatchEvent(new WheelEvent('wheel',{deltaY:40,cancelable:true}))))
  await page.mouse.down()
  await page.waitForSelector(hero+'[data-spinning="true"]')
  const tab=await page.context().newPage()
  await tab.bringToFront()
  // Headless Chromium may keep every tab focused.
  if(await page.evaluate(()=>document.hasFocus())){
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    console.log('Blur tab disimulasikan pada Chrome headless')
  }
  await tab.close()
  await page.bringToFront()
  await page.waitForSelector(hero+'[data-spinning="false"]',{timeout:3000})
  await page.mouse.up()
  await stage.press('Escape')
  await page.waitForSelector(hero+'[data-yaw="0.00000"]')
  console.log('Mouse dan keyboard',id)
}

async function navigation(page){
  await page.setViewportSize({width:1366,height:768})
  await exerciseModel(page,'burger')
  await page.click('.hero button.more')
  await exerciseModel(page,'meal')
  await page.click('.hero .instructions button')
  assert.ok(await page.isVisible('#hero-stage-guide'))
  await page.keyboard.press('Escape')
  assert.ok(await page.isHidden('#hero-stage-guide'))
  await page.click('[data-main=chicken]')
  await ready(page)
  assert.match(await page.innerText('.hero .detail'),/ayam/)
  await page.getByRole('button',{name:'Burger saja'}).click()
  await ready(page)
  for(const id of ['chicken','cola','meal','burger']){
    await page.click('.next')
    await ready(page)
    assert.equal(await page.getAttribute('body','data-product'),id)
    assert.equal(await page.locator('.hero .actions > :visible').count(),1)
    assert.equal(await page.innerText('.hero .actions > :visible'),id==='meal'?'Menu resmi':'Lihat paket')
  }
  await page.click('.next')
  await page.click('.hero button.more')
  await ready(page)
  assert.equal(await page.getAttribute('[data-main=chicken]','aria-pressed'),'true')
  await page.locator(hero).press('ArrowUp')
  await page.setViewportSize({width:1024,height:768})
  await pose(page,1)
  await page.locator(hero).press('ArrowDown')
  await pose(page,0)
  await page.locator(hero).hover()
  await page.mouse.wheel(0,170)
  await page.waitForFunction(()=>scrollY>50)
  await page.click('.scroll')
  await ready(page,'#fries-stage')
  await page.waitForTimeout(850)
  await pose(page,0,'#fries-stage')
  await page.screenshot({path:output+'/fries.png'})
  await page.locator('#fries-stage').press('ArrowUp')
  await pose(page,1,'#fries-stage')
  await page.screenshot({path:output+'/fries-open.png'})
  await page.click('#kentang .more')
  await ready(page)
  await page.waitForFunction(()=>scrollY===0)
  assert.equal(await page.getAttribute('body','data-product'),'meal')
  console.log('Navigasi, pergantian produk dan gulir halaman')
}

async function touch(browser,url){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(10000)
  const client=await page.context().newCDPSession(page)
  const send=(type,x,y)=>client.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{x,y}]
  })
  const swipe=async(x,y,dx,dy)=>{
    await send('touchStart',x,y)
    await send('touchMove',x+dx,y+dy)
    await send('touchEnd')
  }
  await page.goto(url)
  for(const id of ['burger','meal']){
    if(id==='meal') await page.tap('.hero button.more')
    await ready(page)
    await page.waitForTimeout(500)
    if(id==='meal') await page.screenshot({path:output+'/mobile-meal.png'})
    const box=await page.locator(hero).boundingBox()
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2)
    await swipe(x,y,0,-65)
    await pose(page,1)
    await swipe(x,y,0,65)
    await pose(page,0)
    assert.equal(await page.evaluate(()=>scrollY),0)
    await swipe(x,y,65,0)
    assert.notEqual(Number(await page.getAttribute(hero,'data-yaw')),0)
    await send('touchStart',x,y)
    await page.waitForSelector(hero+'[data-spinning="true"]')
    await send('touchMove',x,y-60)
    await send('touchEnd')
    await page.waitForSelector(hero+'[data-spinning="false"][data-target="0"]')
    await page.touchscreen.tap(x,y)
    await page.touchscreen.tap(x,y)
    await page.waitForSelector(hero+'[data-yaw="0.00000"]')
    assert.equal(await page.getAttribute(hero,'data-item'),id)
  }
  await swipe(200,155,85,0)
  await page.waitForSelector('#hero-stage[data-item="cola"]')
  await ready(page)
  await page.tap('.nav-toggle')
  await page.waitForSelector('#nav a:focus')
  await page.locator('.hero .visual').evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)))
  await page.screenshot({path:output+'/nav-test.png'})
  await page.keyboard.press('Escape')
  await page.waitForSelector('.nav-toggle[aria-expanded="false"]:focus')
  await page.tap('.nav-toggle')
  await page.tap('#nav a[href="#menu"]')
  await page.waitForURL('**/#menu')
  await page.waitForFunction(()=>Math.abs(document.querySelector('#menu').getBoundingClientRect().top-document.querySelector('header').offsetHeight)<2)
  assert.ok(await page.isHidden('#nav'))
  await page.screenshot({path:output+'/mobile-menu.png'})
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#menu').getBoundingClientRect().top<100)
  assert.ok(await page.evaluate(()=>document.querySelector('#menu h2').getBoundingClientRect().top>=document.querySelector('header').offsetHeight))
  await page.close()
  console.log('Usap, tahan, ketuk ganda, menu ponsel dan tautan bagian')
}

async function fallbacks(browser,url){
  for(const mode of ['reduce','noWebGL','saveData','broken','slow']){
    const page=await browser.newPage({viewport:{width:360,height:800},reducedMotion:mode==='reduce'?'reduce':'no-preference'})
    page.setDefaultTimeout(10000)
    const models=[]
    page.on('request',r=>{if(r.url().endsWith('.glb')) models.push(r.url())})
    if(mode==='reduce') await page.clock.setFixedTime(new Date('2027-01-01T00:00:00+07:00'))
    if(mode==='noWebGL') await page.addInitScript(()=>{window.WebGL2RenderingContext=undefined})
    if(mode==='saveData') await page.addInitScript(()=>Object.defineProperty(navigator.connection,'saveData',{value:true}))
    const failure=mode==='broken' && page.waitForEvent('requestfailed',r=>r.url().endsWith('/cola.glb'))
    if(mode==='broken') await page.route('**/cola.glb',route=>route.abort())
    const delayed=mode==='slow' && page.waitForRequest('**/burger.glb')
    let resume
    if(mode==='slow'){
      const pause=new Promise(resolve=>{resume=resolve})
      await page.route('**/burger.glb',async route=>{await pause;await route.continue()})
    }
    await page.goto(url,{waitUntil:'domcontentloaded'})
    assert.equal(await page.getAttribute('.official','href'),'https://www.mcdonalds.co.id/menu/')
    assert.equal(await page.getAttribute('#restoran a','href'),'https://www.mcdonalds.co.id/locations')
    if(mode==='reduce') assert.equal(await page.getAttribute('#promo a','href'),'https://www.mcdonalds.co.id/promo')
    if(mode==='slow'){
      await delayed
      await page.locator('#hero-stage img').evaluate(img=>img.decode())
      await page.locator('.official').click({trial:true})
      await page.waitForFunction(()=>performance.getEntriesByName('first-contentful-paint').length>0)
      assert.ok(await page.isHidden('canvas'))
      await page.screenshot({path:output+'/mobile-poster.png'})
      await page.locator(hero).press('ArrowUp')
      assert.ok(await page.isVisible('#hero-stage.expanded .poster'))
      resume()
      await ready(page)
      await pose(page,1)
    } else {
      if(mode==='broken') await ready(page)
      await page.click('.hero button.more')
      if(mode==='broken') await failure
      await page.waitForSelector('#hero-stage .poster img')
      await page.locator(hero).press('ArrowUp')
      await page.waitForSelector('#hero-stage.expanded .assembled')
      await page.waitForFunction(()=>[...document.querySelectorAll('#hero-stage img')].every(img=>img.naturalWidth>0))
      assert.equal(await page.locator('#hero-stage img').count(),3)
      assert.ok(await page.isHidden('canvas'))
      if(mode!=='broken') assert.deepEqual(models,[])
      else assert.ok(models.some(url=>url.endsWith('cola.glb')))
      if(mode==='reduce') await page.screenshot({path:output+'/static-meal.png'})
      await page.locator(hero).press('ArrowDown')
      await page.waitForSelector('#hero-stage:not(.expanded) .pic-meal')
    }
    await page.close()
    console.log('Mode',mode)
  }
}

async function run(){
  mkdirSync(output,{recursive:true})
  const preview=process.argv.includes('--preview')
  const server=spawn(process.execPath,['tools/server.js',...(preview?['--preview']:[])],{windowsHide:true})
  let browser
  try{
    const [line]=await once(server.stdout,'data')
    const url=line.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
    browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
    console.log('Chromium',browser.version(),preview?'dist':'site',url)
    const context=await browser.newContext({viewport:{width:1366,height:768}})
    const page=await context.newPage()
    page.setDefaultTimeout(10000)
    const errors=[], glbs=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('response',r=>{
      if(r.status()>=400) errors.push(r.url())
      if(r.url().endsWith('.glb')){
        glbs.push(r.url())
        if(r.headers()['content-type']!=='model/gltf-binary') errors.push('MIME '+r.url())
      }
    })
    await layouts(page,url)
    await navigation(page)
    assert.deepEqual(errors,[])
    assert.equal(glbs.length,new Set(glbs).size)
    await context.close()
    await touch(browser,url)
    await fallbacks(browser,url)
    console.log('Tes browser lulus')
  } finally {
    server.kill()
    await browser?.close()
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})

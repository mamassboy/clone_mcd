import * as T from './vendor/three.js'

const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder)
const cache = new Map()
let renderer, environment

function init() {
  const gl = new T.WebGLRenderer({ antialias:true, alpha:true, powerPreference:'high-performance' })
  gl.toneMapping = T.ACESFilmicToneMapping
  gl.toneMappingExposure = 1.02
  gl.shadowMap.enabled = true
  gl.shadowMap.type = T.PCFShadowMap
  const pm = new T.PMREMGenerator(gl)
  const room = new T.RoomEnvironment()
  environment = pm.fromScene(room, .055, .1, 100, { size:64 })
  room.dispose()
  pm.dispose()
  renderer = gl
}

function load(key) {
  if (!cache.has(key)) {
    const url = '/media/'+key+'.glb'
    cache.set(key,loader.loadAsync(url).then(({scene})=>{
      scene.traverse(o=>{
        if (o.isMesh) {
          o.receiveShadow = true
          o.castShadow = !o.material.transparent
          for(const map of [o.material.map,o.material.normalMap,o.material.roughnessMap]){
            if(map) map.anisotropy = 4
          }
        }
        o.renderOrder = ({Cola_Script:8, Cola_Glass:3, Cola_Dew:5, Cola_Rim:6})[o.name] || 0
      })
      return scene
    }))
  }
  return cache.get(key)
}

function move({o,position,rotation},p,meal) {
  const d = o.userData
  o.position.copy(position)
  o.rotation.copy(rotation)
  if (!p) return
  if (Number.isFinite(d.explodeY)) {
    o.position.y += d.explodeY*p*(meal ? .52 : .82)
  } else if(o.name.startsWith('Fries_Stick_')) {
    const f = p*(1-.71*d.delay)
    const id = Number(o.name.slice(-2))
    o.position.y += d.lift*f*.86+.044*p
    o.position.x *= 1+.56*f
    o.rotation.z -= d.lean*f*1.48
    o.rotation.x += Math.sin(id*22)*.28*f
    o.rotation.y += Math.cos(id)*1.34*f
  } else if(o.name.startsWith('Cola_Ice_')) {
    o.position.y += d.lift*p
    o.position.x += d.travelX*p
    o.position.z *= 1+.24*p
    o.rotation.x += d.spin*.69*p
    o.rotation.y += d.spin*1.18*p
  } else if(o.name==='Cola_Straw') {
    o.position.x += .047*p
    o.position.y += d.lift*p
  } else if(o.name==='Chicken_Drumstick') {
    o.position.x += .025*p
    o.rotation.y -= .11*p
  } else if(o.name==='Chicken_Thigh') {
    o.position.x -= .014*p
    o.position.y += .088*p
    o.rotation.z += .24*p
    o.rotation.y += .1*p
  } else if(o.name.startsWith('Chicken_Crumb_')) {
    o.position.x += d.travelX*p
    o.position.y += d.travelY*p
    o.position.z += d.travelZ*p
    o.rotation.x += d.spin*p
    o.rotation.z -= d.spin*p*.58
  }
}

// Cache a compact sample of the geometry for fitting all poses, including rotated meals.
function sample(mesh) {
  const pos = mesh.geometry.attributes.position
  const points = []
  const step = Math.max(1,Math.floor(pos.count/900))
  for(let i=0; i<pos.count; i+=step) points.push(pos.getX(i),pos.getY(i),pos.getZ(i))
  return {mesh,points:new Float32Array(points)}
}
function bounds(parts, angle) {
  let left=Infinity, right=-Infinity, bottom=Infinity, top=-Infinity
  const c=Math.cos(angle), s=Math.sin(angle)
  for(const {mesh,points} of parts){
    const m=mesh.matrixWorld.elements
    const a=c*m[1]-s*m[2], b=c*m[5]-s*m[6], d=c*m[9]-s*m[10], off=c*m[13]-s*m[14]
    for(let j=0;j<points.length;j+=3){
      const x=points[j],y=points[j+1],z=points[j+2]
      const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=a*x+b*y+d*z+off
      left=Math.min(left,u)
      right=Math.max(right,u)
      bottom=Math.min(bottom,v)
      top=Math.max(top,v)
    }
  }
  return {x:(left+right)/2,y:(bottom+top)/2,w:right-left,h:top-bottom}
}
function studio() {
  const scene = new T.Scene()
  scene.environment = environment.texture
  scene.environmentIntensity = .31
  function light(color,strength,x,y,z) {
    const l = new T.DirectionalLight(color,strength)
    l.position.set(x,y,z)
    scene.add(l)
    return l
  }
  const key = light(0xfff0d9,2.55,-.41,.53,.34)
  key.castShadow = true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{near:.05,far:1.6,left:-.31,right:.31,top:.43,bottom:-.31})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias = -.00014
  key.shadow.normalBias = .00026
  light(0xffcf91,2.8,.41,.29,-.34)
  light(0xfff7ef,.65,.23,.03,.39)
  scene.add(new T.HemisphereLight(0xfff6ec,0xe28953,.35))
  return {scene,key}
}

// One shared WebGL renderer. Each stage keeps its last frame when both are in view.
export async function modelFor(id,main) {
  const meal = id==='meal'
  const keys = meal ? [main,'fries','cola'] : [id]
  const models = await Promise.all(keys.map(load))
  if(!renderer) init()
  const {scene,key} = studio()
  const group = new T.Group()
  const rig = new T.Group()
  const camera = new T.OrthographicCamera(-1,1,1,-1,.005,3)
  scene.add(rig)
  rig.add(group)
  const moving = [], parts = [], items = {}
  for (const [i,model] of models.entries()) {
    const o = items[keys[i]] = model.clone(true)
    group.add(o)
    o.traverse(child=>{
      if(child.isMesh) parts.push(sample(child))
      if(Number.isFinite(child.userData.explodeY) || Number.isFinite(child.userData.lift) || child.name.startsWith('Chicken_')) {
        moving.push({o:child,position:child.position.clone(),rotation:child.rotation.clone()})
      }
    })
  }
  if(meal) {
    items.fries.position.set(-.092,.002,-.022)
    items.fries.rotation.y=.20
    items.cola.position.set(.10,.002,-.017)
    items.cola.rotation.y=-.128
    items[main].rotation.y=-.09
    if(main==='chicken') items.chicken.scale.setScalar(.83)
  }
  function pose(p,yaw) {
    if(meal){
      items[main].position.set(.006,main==='burger'?.052+.091*p:0,.077)
    } else {
      rig.rotation.z = ({burger:.115,chicken:-.06,cola:-.085,fries:.10})[id]*(1-p)
    }
    group.rotation.y = yaw+(id==='fries' ? .12 : 0)
    for(const part of moving) move(part,p,meal)
    group.updateWorldMatrix(true,true)
  }
  // Base zoom is tied to pose, not to yaw, to avoid pulses during rotation.
  const elevation = p => ({meal:.15,burger:.165,chicken:.26,fries:.13,cola:.18})[id] - p*.068
  const frames = [0,1].map(p=>{pose(p,0); return bounds(parts,elevation(p))})
  function draw(canvas,{progress:p,yaw}) {
    const dpr = Math.min(devicePixelRatio,1.65)
    const width = Math.round(canvas.clientWidth*dpr), height = Math.round(canvas.clientHeight*dpr)
    if(!width || !height) return
    if(renderer.getContext().isContextLost()) throw Error('WebGL unavailable')
    if(renderer.domElement.width!==width || renderer.domElement.height!==height) renderer.setSize(width,height,false)
    const aspect = width/height
    pose(p,yaw)
    const angle = elevation(p)
    const current = bounds(parts,angle)
    const fit = f=>Math.max(f.h,f.w/aspect)
    const extent = Math.max(fit(current),fit(frames[0])*(1-p)+fit(frames[1])*p)
    const half = extent*(meal || id==='chicken' ? .54 : .525)
    Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half})
    const cy = current.y*Math.cos(angle), cz = -current.y*Math.sin(angle)
    camera.position.set(current.x,cy+Math.sin(angle),cz+Math.cos(angle))
    camera.lookAt(current.x,cy,cz)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    if(canvas.width!==width || canvas.height!==height) {canvas.width=width;canvas.height=height}
    const ctx = canvas.getContext('2d')
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(renderer.domElement,0,0)
    const shadow = canvas.parentElement.style
    shadow.setProperty('--contact',(50+25*current.h/half)+'%')
    shadow.setProperty('--spread',(43*current.w/(half*aspect))+'%')
    canvas.dataset.drawn=p.toFixed(4)
  }
  return {draw,dispose(){key.shadow.dispose();scene.clear()}}
}

export function disposeAll(){
  const used = new Set()
  for(const promise of cache.values()) promise.then(model=>{
    model.traverse(o=>{
      if(!o.isMesh) return
      used.add(o.geometry)
      used.add(o.material)
      for(const value of Object.values(o.material)) if(value?.isTexture) used.add(value)
    })
    for(const item of used) item.dispose()
    used.clear()
  }).catch(()=>{})
  cache.clear()
  environment?.dispose()
  renderer?.dispose()
  renderer=undefined
}

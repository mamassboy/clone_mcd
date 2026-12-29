import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(t:number)=>{const x=clamp(t);return x*x*(3-2*x)};
export class BurgerStage {
 private renderer?:THREE.WebGLRenderer;
 private scene?:THREE.Scene;
 private camera?:THREE.OrthographicCamera;
 private mixer?:THREE.AnimationMixer;
 private root?:THREE.Group;
 private model?:THREE.Object3D;
 private duration=6;
 private progress=0;
 private actual=0;
 private last=0;
 private visible=true;
 private raf=0;
 private stopped=false;
 private aspect=1;
 private lastRendered=-1;
 private needsRender=true;
 private lastDraw=0;
 private room?:THREE.WebGLRenderTarget;
 private resizeObserver?:ResizeObserver;
 private visibilityObserver?:IntersectionObserver;
 constructor(private host:HTMLElement,private url:string,private reduced:MediaQueryList,private onFallback:()=>void){ void this.start(); }
 setProgress(p:number){this.progress=clamp(p);if(this.reduced.matches)this.actual=this.progress;}
 private fallback(){this.host.classList.remove('is-ready');this.host.dataset.mode='fallback';this.stopped=true;cancelAnimationFrame(this.raf);this.renderer?.dispose();this.renderer?.domElement.remove();this.room?.dispose();this.resizeObserver?.disconnect();this.visibilityObserver?.disconnect();this.onFallback();}
 private async start(){
   try{
     const memory=(navigator as Navigator & {deviceMemory?:number}).deviceMemory;
     if(!window.WebGL2RenderingContext || (memory!==undefined && memory<=2))throw Error('WebGL2 unavailable or low-memory device');
     const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true});
     this.renderer=renderer;renderer.setClearColor(0x000000,0);renderer.shadowMap.enabled=innerWidth>=760;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<760?1.5:2));
     renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.82;
     renderer.domElement.setAttribute('aria-hidden','true');renderer.domElement.addEventListener('webglcontextlost',(e)=>{e.preventDefault();this.fallback();},{once:true});
     this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(-2,2,2,-2,.05,60);
     const pmrem=new THREE.PMREMGenerator(renderer);const env=new RoomEnvironment();this.room=pmrem.fromScene(env,.04);this.scene.environment=this.room.texture;this.scene.environmentIntensity=.44;env.dispose();pmrem.dispose();
     const light=(color:number,intensity:number,pos:number[])=>{const l=new THREE.DirectionalLight(color,intensity);l.position.set(pos[0],pos[1],pos[2]);this.scene!.add(l);return l};
     const key=light(0xffead7,2.2,[-3,5,6]);if(renderer.shadowMap.enabled){key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-3.3;key.shadow.camera.right=3.3;key.shadow.camera.top=4.2;key.shadow.camera.bottom=-4.2;key.shadow.camera.near=.1;key.shadow.camera.far=20;key.shadow.normalBias=.015;key.shadow.bias=-.0003;key.target.position.set(0,.9,0);this.scene.add(key.target);}light(0xfff3e2,.60,[4,2,3]);light(0xffc57e,1.22,[1,4,-4]);light(0xdce5ff,.15,[0,0,5]);
     const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
     const gltf=await loader.loadAsync(this.url);
     if(this.stopped)return;
     gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
     const root=new THREE.Group();this.root=root;root.add(gltf.scene);this.model=gltf.scene;this.scene.add(root);
     // Blender Z-up is transformed by glTF exporter into Y-up. Keep rig and names untouched.
     this.mixer=new THREE.AnimationMixer(gltf.scene);
     if(!gltf.animations.length)throw Error('Animation missing');
     this.duration=Math.max(...gltf.animations.map(c=>c.duration));
     for(const clip of gltf.animations){const action=this.mixer.clipAction(clip);action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play()}
     this.host.appendChild(renderer.domElement);this.resize();
     this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.host);
     this.visibilityObserver=new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting});this.visibilityObserver.observe(this.host);
     this.host.classList.add('is-ready');this.host.dataset.mode='webgl';this.last=performance.now();this.tick(this.last);
   }catch(error){console.warn('Burger stage fallback:',error);this.fallback();}
 }
 private resize(){if(!this.renderer||!this.camera)return;const {width,height}=this.host.getBoundingClientRect();if(width<=0||height<=0)return;this.aspect=width/height;this.renderer.setSize(width,height,false);this.needsRender=true}
 private tick=(t:number)=>{
   if(this.stopped)return;this.raf=requestAnimationFrame(this.tick);
   const dt=Math.min(.05,(t-this.last)/1000);this.last=t;
   if(!this.visible||document.hidden)return;
   if(!this.renderer||!this.scene||!this.camera||!this.root||!this.mixer)return;
   const rm=this.reduced.matches;
   this.actual=rm?this.progress:this.actual+(this.progress-this.actual)*(1-Math.exp(-dt*10));
   // Discrete stable endpoint snapshots under reduced motion; no continuous camera or float.
   const p=rm?(this.actual<.25?0:this.actual<.75?.5:1):this.actual;
   if(rm&&!this.needsRender&&p===this.lastRendered)return;
   if(!rm&&t-this.lastDraw<(innerWidth<760?32:16))return;
   this.lastDraw=t;this.lastRendered=p;this.needsRender=false;
   const explode=smooth((p-.12)/.36)*(1-smooth((p-.63)/.30));
   // Map 0–1 directly to the original Blender clip. Reset/seek deterministically even in reverse.
   this.mixer.setTime(Math.min(this.duration-.0001,p*this.duration));
   this.root.position.y=rm?0:Math.sin(t*.0015)*.028*(1-explode);
   this.root.rotation.y=rm?0:Math.sin(t*.00031)*.032;
   const zoom=THREE.MathUtils.lerp(3.20,5.35,explode);
   const half=Math.max(zoom/2,1.49/this.aspect);
   this.camera.left=-half*this.aspect;this.camera.right=half*this.aspect;this.camera.top=half;this.camera.bottom=-half;this.camera.updateProjectionMatrix();
   const ax=rm?.45:.45+.04*Math.sin(p*Math.PI);
   this.camera.position.set(Math.sin(ax)*8.2,3.15-.27*explode,Math.cos(ax)*8.2);
   this.camera.lookAt(0,.91,0);
   this.renderer.render(this.scene,this.camera);
   this.host.dataset.progress=p.toFixed(3);
   const top=this.model?.getObjectByName('07_Top_Sesame_Bun');
   const bottom=this.model?.getObjectByName('01_Bottom_Bun');
   if(top&&bottom)this.host.dataset.layerSpread=(top.getWorldPosition(new THREE.Vector3()).y-bottom.getWorldPosition(new THREE.Vector3()).y).toFixed(3);
 };
}

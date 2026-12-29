import {NodeIO, VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld, simplify, textureCompress, dedup, resample, meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
const [src,dst]=process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(src);
const root=doc.getRoot();
const original=root.listAnimations().slice();
const merged=doc.createAnimation('Burger_Explode_Reassemble');
for(const a of original){
 for(const s of a.listSamplers())merged.addSampler(s);
 for(const c of a.listChannels())merged.addChannel(c);
 a.dispose();
}
const stats=()=>({nodes:root.listNodes().length,meshes:root.listMeshes().length,triangles:root.listMeshes().flatMap(m=>m.listPrimitives()).reduce((count,p)=>count+(p.getIndices()?.getCount()||0)/3,0),animations:root.listAnimations().map(a=>({name:a.getName(),channels:a.listChannels().length})),textures:root.listTextures().length});
console.log('before',stats());
await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:.71,error:.001,lockBorder:true}),
    resample(),dedup(),
    textureCompress({encoder:sharp,targetFormat:'webp',resize:[768,768],quality:88,slots:/baseColorTexture/}),
    textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:95,slots:/normalTexture/}),
    textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:91,slots:/metallicRoughnessTexture/}),
    meshopt({encoder:MeshoptEncoder,level:'medium'}));
console.log('after',stats());
await io.write(dst,doc);
const check=await io.read(dst),r=check.getRoot();console.log('verified',fs.statSync(dst).size,'bytes',r.listAnimations().map(a=>({name:a.getName(),channels:a.listChannels().length,duration:Math.max(...a.listSamplers().map(s=>Math.max(...s.getInput().getArray())))})));
fs.writeFileSync(dst+'.json',JSON.stringify({bytes:fs.statSync(dst).size,...stats(),layerNodes:r.listNodes().filter(n=>/^0[1-7]_/.test(n.getName())).map(n=>n.getName()),extensions:r.listExtensionsUsed().map(e=>e.extensionName)},null,2));

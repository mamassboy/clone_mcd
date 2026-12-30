// One-time asset preparation. The website itself has no dependency on sharp.
const fs = require('node:fs')
const sharp = require('sharp')
const kit = 'Aset/McD-Figma-Kit/McD-Figma-Kit/'
const sides = 'Aset/McD-Figma-Sides/Figma/'
const chicken = 'Aset/McD-Ayam-3D/'
const base = 'site/media/'
fs.mkdirSync(base,{recursive:true})
fs.mkdirSync('site/vendor',{recursive:true})

const viewer = fs.readFileSync('Aset/McD-Gestur-3D.html','utf8')
const code = viewer.split('<script>')[1].split('</script>')[0]
const end = code.indexOf('async function vd(')
if (end < 600000 || !code.includes('new Lo().setMeshoptDecoder(xd)')) throw Error('Unexpected viewer version')
// Reuse the supplied MIT bundle only up to the end of Meshopt. No viewer or base64 models.
const exportsMap = {
  Ro:'WebGLRenderer', Ri:'Scene', ei:'OrthographicCamera', jt:'Group', Lo:'GLTFLoader', xd:'MeshoptDecoder',
  Io:'RoomEnvironment', Cs:'PMREMGenerator', Fi:'DirectionalLight', ur:'HemisphereLight', mr:'ACESFilmicToneMapping',
  Ui:'PCFShadowMap', sr:'CanvasTexture', ft:'SRGBColorSpace', on:'MeshBasicMaterial', st:'Mesh', Li:'PlaneGeometry'
}
const library = code.slice(0,end).replace('(()=>{/**','/**') + '\nexport { ' +
  Object.entries(exportsMap).map(([a,b])=>a+' as '+b).join(', ')+' };\n'
fs.writeFileSync('site/vendor/three.js', library)
fs.writeFileSync(base+'archivo-black.woff2',Buffer.from(viewer.match(/woff2;base64,([^)]*)/)[1],'base64'))
fs.writeFileSync(base+'OFL.txt',viewer.split('</script><!-- ').pop().split(' -->')[0])
for(const [id,dir] of Object.entries({burger:'Aset/Double-Melt-Burger-3D/burger/',fries:'Aset/',cola:'Aset/',chicken:chicken+'Web/'})){
  fs.copyFileSync(dir+id+'-optimized.glb',base+id+'.glb')
}
fs.copyFileSync('Aset/McD-Gestur-Web/McD-Gestur-Web/src/gestures.js','site/gestures.js')

async function prepare(){
  const files = {
    burger:sides+'Burger.png', 'burger-air':'Aset/Double-Melt-Burger-3D/burger/burger-exploded.png',
    chicken:chicken+'Figma/chicken.png', 'chicken-air':chicken+'Figma/chicken-open.png',
    cola:sides+'Cola.png', 'cola-air':sides+'Cola-Air.png', fries:sides+'Fries.png',
    'fries-air':sides+'Fries-Air.png', meal:sides+'Paket.png'
  }
  for (const [id, file] of Object.entries(files)){
    const img = sharp(file)
    const {width,height} = await img.metadata()
    console.log(id, width, height)
    await img.clone().resize(1280,1160,{fit:'inside',withoutEnlargement:true}).webp({quality:86}).toFile(base+id+'.webp')
    if(!id.endsWith('-air')){
      await img.clone().resize(200,170,{fit:'inside'}).webp({quality:88}).toFile(base+id+'-small.webp')
      await img.clone().resize(680,640,{fit:'inside'}).webp({quality:84}).toFile(base+id+'-mid.webp')
    }
  }
  const label = await sharp(files.burger).resize(710).png().toBuffer()
  await sharp({create:{width:1200,height:630,channels:3,background:'#be101d'}}).composite([
    {input:label,left:245,top:47}
  ]).jpeg({quality:87}).toFile(base+'double-melt.jpg')
  const seeds = await sharp(kit+'Layers/Burger_SesameSeeds.png').resize(750).png().toBuffer()
  await sharp(seeds).toFile('.work/seeds.png')
}
prepare()

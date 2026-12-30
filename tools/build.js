import { cpSync, statSync } from 'node:fs'
import { join } from 'node:path'
const publicFiles = ['index.html','main.js','style.css','stage.js','gestures.js','data.js','model.js','vendor','media']
for (const f of publicFiles) {
  if(!statSync(join('site',f)).size && !statSync(join('site',f)).isDirectory()) throw Error(f)
  cpSync(join('site',f),join('dist',f),{recursive:true})
}
console.log('Build lokal selesai di dist/')

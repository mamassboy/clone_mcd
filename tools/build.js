import { cpSync, statSync } from 'node:fs'
import { join } from 'node:path'

const projectRoot = join(import.meta.dirname, '..')
const publicFiles = ['index.html','main.js','style.css','stage.js','gestures.js','data.js','model.js','vendor','media']
for (const file of publicFiles) {
  const source = join(projectRoot, 'site', file)
  const info = statSync(source)
  if (!info.isDirectory() && !info.size) throw Error(file)
  cpSync(source, join(projectRoot, 'dist', file), { recursive: true })
}
console.log('Build lokal selesai di dist/')

import { readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
for (const root of ['site','tools','tests']) {
  for(const f of readdirSync(root,{recursive:true})) {
    if(/\.c?js$/.test(f)) execFileSync(process.execPath,['--check',join(root,f)],{stdio:'inherit'})
  }
}
console.log('Sintaks JavaScript valid')

import { existsSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const projectRoot = join(import.meta.dirname, '..')
for (const folder of ['site', 'tools', 'tests']) {
  const root = join(projectRoot, folder)
  if (folder === 'tests' && !existsSync(root)) continue

  for (const file of readdirSync(root, { recursive: true })) {
    if (/\.c?js$/.test(file)) {
      execFileSync(process.execPath, ['--check', join(root, file)], { stdio: 'inherit' })
    }
  }
}
console.log('Sintaks JavaScript valid')

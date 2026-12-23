// Run with node scripts/sync-starter-skills.ts after editing packages/tools/skills/.
import { cpSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { places } from '../packages/tools/src/check-words/packages/skills.ts'

const packages = join(import.meta.dirname, '../packages')
for (const place of places) {
  const destination = join(packages, 'create-automata/template', place)
  rmSync(destination, { recursive: true, force: true })
  cpSync(join(packages, 'tools/skills'), destination, { recursive: true })
  cpSync(join(packages, 'tools/skills'), join(packages, 'create-automata/template-3d', place), { recursive: true })
  console.log(`Copied starter skills to ${place}.`)
}

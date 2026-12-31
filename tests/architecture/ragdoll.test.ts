import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { references } from '../../scripts/module-paths.ts'

test('only world play starts ragdolls and the 3D package stays independent of physics', () => {
  const callers: string[] = []
  for (const path of new Bun.Glob('{packages,scripts,examples}/**/*.{ts,js,mjs,svelte}').scanSync('.')) {
    const file = path.replaceAll('\\', '/')
    if (/\/(node_modules|dist|tests|build)\/|\.(test|spec)\.ts$/.test(file)) continue
    const source = readFileSync(file, 'utf8')
    if (file.startsWith('packages/3d/src/'))
      for (const { value } of references(file, source))
        expect(value, file).not.toMatch(/^@automataframework\/physics(?:\/|$)/)
    const code =
      file === 'packages/physics/src/index.ts'
        ? source.replace(/export \{[^}]*\} from '\.\/joints\/ragdoll\.ts'/, '')
        : file === 'packages/physics/src/joints/ragdoll.ts'
          ? source.replace('export function startRagdoll3D(', '')
          : source
    if (/\bstartRagdoll3D\b(?!['"]\s*,)/.test(code)) callers.push(file)
  }
  expect(callers).toEqual(['packages/worlds/src/play/ragdoll.ts'])
})

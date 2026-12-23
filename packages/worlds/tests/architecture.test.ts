import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }

const root = resolve(import.meta.dir, '..')
const layers = [
  'map-plane',
  'paths-3d',
  'walker-3d',
  'maps-3d',
  'solid-parts',
  'environment-schema',
  'environment-compile',
  'environment-check',
  'world-questions',
  'brains-3d',
  'area-schema',
  'portals',
  'world-play',
  'landing-feel',
  'built-world',
]

test('PHY-57 worlds features import downwards', () => {
  expect(layerProblems(resolve(root, 'src'), layers)).toEqual([])
})

const imports = /(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g

test('PHY-58 main reaches physics only through type imports', () => {
  const physics = '@automataframework/physics'
  expect(manifest.dependencies).not.toHaveProperty(physics)
  expect(manifest.peerDependencies[physics]).toBe('workspace:*')
  expect(manifest.peerDependenciesMeta[physics].optional).toBe(true)
  const files = new Set([resolve(root, 'src/index.ts')])
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(imports)) {
      const name = match[1]!
      if (name.startsWith('.')) files.add(resolve(file, '..', name))
      if (name.includes('physics')) {
        expect(name, file).toBe(physics + '/kinds')
        expect(text.slice(0, match.index), file).toMatch(/import type\s*\{[^}]*\}\s*$/)
      }
    }
  }
})

test('PHY-28, PHY-59 and PHY-60 worlds use deterministic maths and public extensions without a second search', () => {
  for (const entry of new Bun.Glob('{src,tests}/**/*.ts').scanSync({ cwd: root })) {
    const file = entry.replaceAll('\\', '/')
    const text = readFileSync(resolve(root, file), 'utf8')
    const source = file.startsWith('src/')
    if (source) {
      expect(text, file).not.toMatch(/\b(heap|openList|openSet|findRoute)\b/i)
      text.split('\n').forEach((line, index) => {
        expect(line, file + ':' + (index + 1)).not.toMatch(/Math\.(sin|cos|tan|atan2|acos|exp|pow)\s*\(/)
      })
    }
    for (const match of text.matchAll(imports)) {
      const name = match[1]!
      if (name.includes('extensions')) {
        if (file.includes('/brains-3d/')) expect(name, file).toMatch(/^@automataframework\/extensions\/(paths|brains)$/)
        else if (file.includes('/walker-3d/'))
          expect(name, file).toMatch(/^@automataframework\/extensions\/(paths|sequences)$/)
        else expect(name, file).toMatch(/^@automataframework\/extensions\/(paths|maps|life|levels|goals)$/)
      }
    }
  }
})

test('PHY-58 Node imports worlds without physics or WebAssembly', () => {
  execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `
    import {registerHooks} from 'node:module'
    import {existsSync} from 'node:fs'
    import {resolve} from 'node:path'
    import config from '../../tsconfig.json' with {type:'json'}
    const built = existsSync('dist/index.js')
    if (!built) await import('./src/features/map-plane/plane.ts')
    registerHooks({resolve(name,context,next){
      if(name.includes('physics') || name.includes('rapier')) throw Error(name)
      if (!built && name.startsWith('@automataframework/')) {
        const paths = config.compilerOptions.paths
        const pattern = Object.keys(paths).find(key => key.endsWith('*') && name.startsWith(key.slice(0,-1)))
        const file = paths[pattern][0].replace('*',name.slice(pattern.length-1))
        return next(resolve('../..',file),context)
      }
      return next(name,context)
    }})
    globalThis.WebAssembly=undefined
    await import(built ? '@automataframework/worlds' : './src/index.ts')
  `,
    ],
    { cwd: root },
  )
})

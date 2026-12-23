import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve, relative, sep } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'

const root = resolve(import.meta.dir, '../../..')
const source = resolve(import.meta.dir, '../src')
const read = (file: string) => readFileSync(resolve(root, file), 'utf8')
const rapier = '@dimforge/rapier3d-deterministic-compat'
const layers = [
  'units',
  'layers',
  'shapes',
  'settings',
  'movement-settings',
  'snapshot',
  'engine',
  'world',
  'bodies',
  'touches',
  'part',
  'queries',
  'scene-bodies',
  'floating-capsule',
  'movement',
]
const kinds = ['layers', 'shapes', 'settings', 'movement-settings']
const files = (pattern: string) =>
  Array.from(new Bun.Glob(pattern).scanSync({ cwd: root }), (file) => file.replaceAll('\\', '/')).filter(
    (file) => !/(^|\/)(node_modules|dist|build)\//.test(file),
  )

test('features import downwards and kinds reaches only schema features', () => {
  expect(layerProblems(source, layers)).toEqual([])
  for (const file of files('packages/physics/src/**/*.ts')) {
    const part = file.split('/')[4] ?? ''
    const text = read(file)
    if (text.includes(rapier)) expect(['engine', 'world', 'bodies', 'touches', 'queries'], file).toContain(part)
    if (kinds.includes(part) || file.endsWith('/kinds.ts')) {
      for (const match of text.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) {
        const path = match[1]!
        if (path.startsWith('.'))
          expect(kinds, file).toContain(relative(source, resolve(root, file, '..', path)).split(sep)[1]!)
        else expect(['zod', '@automataframework/core', '@automataframework/3d/scene'], file).toContain(path)
      }
    }
    text.split('\n').forEach((line, index) => {
      expect(line, `${file}:${index + 1}`).not.toMatch(
        /^(?:export )?(?:let |var |const \w+[^=]*= (?:new (?:Weak)?(?:Map|Set|Array)|\[|\{))/,
      )
    })
  }
})

test('only physics owns Rapier and the other runtimes stay independent', () => {
  const manifest = JSON.parse(read('packages/physics/package.json'))
  expect(manifest.dependencies[rapier]).toBe('0.21.0')
  for (const file of files('**/package.json')) {
    if (file !== 'packages/physics/package.json') expect(read(file), file).not.toContain(rapier)
  }
  for (const file of files('{packages,scripts,tests}/**/*.{ts,js,mjs,svelte}')) {
    const text = read(file)
    for (const match of text.matchAll(/(?:from\s*|(?:import|require)\s*\(?\s*)['"]([^'"]+)['"]/g)) {
      const path = match[1]!
      if (path.startsWith('@dimforge/rapier')) expect(file).toStartWith('packages/physics/src/')
      if (/^packages\/(core|2d|3d|shell|extensions|rooms|art)\/src\//.test(file))
        expect(path, file).not.toMatch(/^@automataframework\/(physics|worlds)\b/)
      if (/^packages\/(physics|worlds)\//.test(file) && path.startsWith('@automataframework/3d'))
        expect(path, file).toBe('@automataframework/3d/scene')
    }
  }
})

function node(script: string, folder: string) {
  return execFileSync('node', ['--input-type=module', '-e', script], { cwd: resolve(root, folder), encoding: 'utf8' })
}

test('plain Node can use kinds with WebAssembly disabled', () => {
  node(
    `
    import {registerHooks} from 'node:module'
    import {existsSync} from 'node:fs'
    const entry = existsSync(new URL(import.meta.resolve('@automataframework/physics/kinds')))
      ? '@automataframework/physics/kinds' : './src/kinds.ts'
    // Warm up Node's own TypeScript loader before disabling WebAssembly.
    if (entry.startsWith('.')) await import('./src/features/layers/layers.ts')
    registerHooks({resolve(name,context,next){
      if(name.includes('rapier')) throw Error(name)
      return next(name,context)
    }})
    globalThis.WebAssembly=undefined
    const {physics3D}=await import(entry)
    physics3D({})
  `,
    'packages/physics',
  )
})

test('the 3D entry and built 2D game include no physics modules', () => {
  const result = node(
    `
    import {rolldown} from 'rolldown'
    import {build} from 'vite'
    import tailwindcss from '@tailwindcss/vite'
    import {resolve} from 'node:path'
    import {debugAliases} from './vite.config.ts'
    import {gameDir,oneAtATime,lockPath} from './tests/lib/test-game.ts'
    const bundle=await rolldown({input:'../3d/src/index.ts',tsconfig:'../../tsconfig.json'})
    const drawing=await bundle.generate({format:'esm'})
    await bundle.close()
    const aliases=['core/browser','core','shell','2d','extensions'].map(name=>({
      find:name==='extensions'?'@automataframework/extensions':new RegExp('^@automataframework/'+name+'$'),
      replacement:resolve('..',name==='extensions'?'extensions/src/entries':name==='core/browser'?'core/src/browser.ts':name+'/src/index.ts')
    }))
    const game=await oneAtATime(lockPath,()=>build({root:gameDir,plugins:[tailwindcss()],logLevel:'silent',resolve:{alias:[...debugAliases,...aliases]},build:{write:false}}))
    for(const output of [drawing.output,game.output]){
      const modules=output.flatMap(chunk=>chunk.moduleIds??[]).map(id=>id.replaceAll('\\\\','/'))
      if(!modules.length) throw Error('Empty bundle')
      if(output === game.output && modules.some(id=>id.includes('/3d/src/features/'))) throw Error('CAM-24: 3D module in the 2D game')
      console.log(JSON.stringify(modules))
    }
  `,
    'packages/shell',
  )
  expect(result).not.toMatch(/@dimforge|rapier3d|(?:packages|@automataframework)\/(?:physics|worlds)\//)
}, 30000)

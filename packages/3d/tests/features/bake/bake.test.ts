import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { bakeProblems3D, bakeModel3D } from '../../../src/bake.ts'
import { checked, bendy } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { bake, bytes, json, options } from './fixture.ts'

test('BAKE-2 two Node processes and two calls produce identical bytes', () => {
  const expected = bake()
  expect(bake()).toEqual(expected)
  expect(checked(bakeModel3D('elsewhere.glb', bytes, options))).toEqual(expected)
  const program = `
    import {registerHooks} from 'node:module'
    const core = new URL('../core/src/index.ts',import.meta.url).href
    registerHooks({resolve(name,context,next){return next(name==='@automataframework/core'?core:name,context)}})
    const {bake}=await import('./tests/features/bake/fixture.ts')
    process.stdout.write(bake())
  `
  for (let run = 0; run < 2; run++)
    expect(
      execFileSync('node', ['--input-type=module', '-e', program], { cwd: new URL('../../../', import.meta.url) }),
    ).toEqual(expected)
}, 20000)
test('BAKE-3 and BAKE-9 seed, exact JSON chunk and whole file digest', () => {
  const output = bake()
  expect(bake({ ...options, seed: 2 })).not.toEqual(output)
  const text = readFileSync(new URL('bendy.txt', import.meta.url), 'utf8').trimEnd()
  expect(json(output)).toBe(text.padEnd(Math.ceil(text.length / 4) * 4))
  expect(createHash('sha256').update(output).digest('hex')).toBe(
    '68548451721d05317df4541d47e2c3c14dacc296ce3e59083fffe6436450b589',
  )
})
const renamed = (joints: Record<string, string>) => bake({ ...options, names: { names: 'own', joints } })
test('the mark checks the input, sorted rig, settings and actual binary chunk', () => {
  const file = 'models/hero.glb'
  const output = bake()
  expect(bakeProblems3D(file, bytes, undefined, options)[0]?.message).toBe('models/hero.splat.glb is not there.')
  expect(bakeProblems3D(file, bytes, output, options)).toEqual([])
  expect(bakeProblems3D(file, bytes, output, { ...options, seed: 2 })[0]?.message).toContain('older')
  expect(renamed({ a: 'head', b: 'hips' })).toEqual(renamed({ b: 'hips', a: 'head' }))
  output[output.length - 1] = output.at(-1)! ^ 1
  expect(bakeProblems3D(file, bytes, output, options)[0]?.message).toContain('changed by hand')
  const input = bendy()
  Object.assign(input.source.materials[0]!, { pbrMetallicRoughness: {} })
  expect(bakeProblems3D(file, glb(input), undefined, options)[0]?.message).toContain('has no texture')
})

test('BAKE-12 a missing skin does not hide a missing figure texture', () => {
  const input = bendy()
  Object.assign(input.source.nodes[0]!, { skin: undefined })
  input.source.skins = []
  Object.assign(input.source.materials[0]!, { pbrMetallicRoughness: {} })
  const file = 'models/hero.glb'
  const source = glb(input)
  expect(bakeProblems3D(file, source, undefined, options)).toEqual([
    {
      file,
      line: 1,
      message: 'hero.glb has no texture, so its splats would have no colour.',
      fix: 'Export it with its base colour texture.',
    },
  ])
  expect(bakeProblems3D(file, source, bake(options, source), options, false)).toEqual([])
})

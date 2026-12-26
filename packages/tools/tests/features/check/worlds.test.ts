import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { scenesFor } from '../../../src/check-models/models.ts'
import { worldsFor } from '../../../src/check-models/worlds.ts'

test('worlds is optional and loaded beside the game without physics', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'worlds-'))
  try {
    expect(await worldsFor(cwd)).toBeUndefined()
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve(import.meta.dirname, '../../../../worlds'), join(modules, 'worlds'), 'junction')
    expect(await worldsFor(cwd)).toMatchObject({
      worldKinds: { environment3D: expect.anything() },
      worldComponents: { area3D: expect.anything(), start3D: expect.anything() },
      worldLinks: [{ kind: 'environment3D' }, { kind: 'brain' }, { kind: 'scene3D' }],
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('the 3D check combines game-local components and locates world links', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'worlds-'))
  try {
    const install = (name: string, file: string, code: string) => {
      const folder = join(cwd, 'node_modules/@automataframework', name, 'dist')
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, file), code)
    }
    install(
      '3d',
      'scene.js',
      `
      export const sceneKind3D = ({components}) => components
      export const sceneCheck = {kind:'scene3D', locate(){}, problems:()=>[]}
      export const resolveScene = (scene, state, prefabs) => Object.keys(prefabs)
    `,
    )
    install(
      'physics',
      'kinds.js',
      `
      export const physicsComponents3D = {body:true}
      export const physicsProblems = (scene, resolved) => [{message: resolved.join(',')}]
    `,
    )
    install(
      'worlds',
      'index.js',
      `
      export const worldKinds = {town:true}
      export const worldComponents = {door:true}
      export const worldLinks = [{
        kind:'town',
        locate(file,lineOf){ this.line = lineOf(['gate']) },
        problems(){ return [{line:this.line}] }
      }]
    `,
    )
    const scenes = await scenesFor(cwd)
    expect(scenes.kinds).toMatchObject({ town: true, scene3D: { door: true, body: true } })
    scenes.inspect('town.json', '{\n"gate":1}')
    const manifest = {
      format: 2 as const,
      id: 'town',
      name: 'Town',
      size: [320, 180] as [number, number],
      languages: ['en'],
      start: 'play' as const,
      extensions: [],
      orientations: 'both' as const,
      fullscreen: 'optional' as const,
      assets: [],
      content: [{ id: 'town', kind: 'town', path: 'town.json' }],
    }
    expect(scenes.problems({ manifest, files: { town: { gate: 1 } } }).map((problem) => problem.line)).toEqual([2])
    const content = [
      { id: 'yard', kind: 'scene3D', path: 'yard.json' },
      { id: 'lamp', kind: 'prefab3D', path: 'lamp.json' },
      { id: 'broken', kind: 'prefab3D', path: 'broken.json' },
    ]
    const files = { yard: { objects: [] }, lamp: { objects: [] }, broken: { objects: {} } }
    scenes.inspect('yard.json', JSON.stringify(files.yard))
    const problems = scenes.problems({ manifest: { ...manifest, content }, files })
    expect(problems.map((problem) => problem.message)).toContain('lamp')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

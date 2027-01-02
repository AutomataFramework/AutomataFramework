import { test, expect } from 'bun:test'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { readBuiltScene, readGlb } from '@automataframework/3d/scene'
import {
  buildCamera,
  buildOrbit,
  buildPose,
  buildCapsule,
  buildFigure,
  buildLooks,
  buildModern,
  buildPhysics,
  buildTroupe,
  buildProps,
  buildSectors,
  buildWorld,
} from '../../scripts/preview.ts'

function checkGarden(folder: string) {
  const asset = (name: string) => readFileSync(join(folder, name + '.glb'))
  expect(asset('brass')).toEqual(
    readFileSync(join(import.meta.dirname, '../../packages/examples-3d/coplanar/public/models/brass/model.glb')),
  )
  const wall = readBuiltScene(asset('shell')).meshes.find((mesh) => mesh.owner === 2)!
  const depth = wall.positions.filter((_, index) => index % 3 === 2)
  expect(new Set(depth)).toEqual(new Set([0, Math.fround(-0.001)]))

  const result = readGlb('urn', asset('urn'))
  if (!result.ok) throw Error(result.problems[0]!.message)
  const mesh = result.value.meshes[0]!
  const { detailLevels } = mesh.extras as { detailLevels: { error: number; indices: number }[] }
  expect(detailLevels).toHaveLength(3)
  let prior = { count: mesh.indices.length, error: 0 }
  for (const { indices, error } of detailLevels) {
    const count = result.value.accessor(indices).length
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThan(prior.count)
    expect(error).toBeGreaterThan(prior.error)
    prior = { count, error }
  }
}

function checkModels(folder: string, expected: number) {
  let motions = 0
  let models = 0
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const parent = entry.parentPath.replaceAll('\\', '/')
    if (!entry.isFile() || parent.split('/').includes('node_modules')) continue
    const data = readFileSync(join(parent, entry.name))
    expect(entry.name).not.toMatch(/bendy/i)
    expect(/bendy|(?:from\s*|import\s*\(?\s*)['"][^'"]*\/tests\//i.test(data.toString())).toBe(false)
    if (entry.name.endsWith('.glb')) {
      const model = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
      if (parent.endsWith('/modern/geometry')) {
        expect(['shell.glb', 'brass.glb', 'urn.glb']).toContain(entry.name)
        expect(model.skins).toBeUndefined()
        continue
      }
      if (/\/(camera|orbit)\/(public\/)?models\/tree$/.test(parent)) {
        expect(['model.glb', 'lod0.glb', 'lod1.glb']).toContain(entry.name)
        expect(model.skins).toBeUndefined()
        expect(model.meshes[0].primitives[0].attributes).toEqual({ POSITION: 0, COLOR_0: 1 })
        continue
      }
      if (
        /\/(camera|orbit)\/(public\/)?built\/courtyard$/.test(parent) &&
        /^crown-[012]\.splat\.glb$/.test(entry.name)
      ) {
        expect(model.skins).toBeUndefined()
        const points = model.meshes[0].primitives[0]
        expect(points.mode).toBe(0)
        expect(points.extensions.KHR_gaussian_splatting.kernel).toBe('ellipse')
        expect(model.accessors[points.attributes.POSITION].count).toBe(700)
        continue
      }
      if (
        /\/(props\/(public\/)?built\/public\/models\/quay|physics\/(public\/)?models\/(crate|barrel))$/.test(parent) &&
        ['model.glb', 'lod0.glb', 'lod1.glb'].includes(entry.name)
      ) {
        expect(model.skins).toBeUndefined()
        expect(model.images[0].mimeType).toBe('image/png')
        expect(model.meshes[0].primitives[0].attributes.POSITION).toBe(0)
        continue
      }
      if (/\/coplanar\/(public\/)?models\/brass$/.test(parent)) {
        expect(['model.glb', 'lod0.glb', 'lod1.glb']).toContain(entry.name)
        expect(model.skins).toBeUndefined()
        expect(model.meshes[0].primitives[0].attributes).toEqual({ POSITION: 0, NORMAL: 1, COLOR_0: 2 })
        continue
      }
      if (entry.name === 'unculled.glb' && /\/coplanar\/(public\/)?built$/.test(parent)) {
        expect(model.skins).toBeUndefined()
        expect(model.meshes.length).toBeGreaterThan(0)
        continue
      }
      if (['shell.glb', 'anatomy.glb'].includes(entry.name) && parent.includes('/built/')) {
        expect(model.skins).toBeUndefined()
        expect(model.meshes.length).toBeGreaterThan(0)
        if (entry.name === 'anatomy.glb') {
          expect(model.extras.instances.length).toBeGreaterThan(0)
          expect(model.meshes[0].primitives[0].attributes.TEXCOORD_1).toBeUndefined()
        }
        continue
      }
      if (parent.includes('/figure/clips/')) {
        expect(model.asset.extras.automataClip.licence).toBe('CC-BY-4.0')
        expect(model.animations[0].name + '.glb').toBe(entry.name)
        expect(model.nodes.length).toBeGreaterThanOrEqual(63)
        motions++
        continue
      }
      expect(model.skins[0].joints.length).toBeGreaterThanOrEqual(63)
      models++
    }
  }
  expect(motions).toBe(expected === 8 ? 14 : 0)
  expect(models).toBe(expected)
}

const builds = {
  pose: buildPose,
  capsule: buildCapsule,
  figure: buildFigure,
  looks: buildLooks,
  modern: buildModern,
  physics: buildPhysics,
  troupe: buildTroupe,
  sectors: buildSectors,
  props: buildProps,
  world: buildWorld,
  camera: buildCamera,
  orbit: buildOrbit,
}
for (const [name, build] of Object.entries(builds))
  test(
    'RST-71 the ' + name + ' example stands alone and ships only full rigs',
    async () => {
      const root = mkdtempSync(join(tmpdir(), 'figure-'))
      try {
        await build(join(root, name))
        if (name === 'modern') checkGarden(join(root, name, 'geometry'))
        if (name === 'figure') checkModels(join(import.meta.dirname, '../../packages/examples-3d'), 6)
        checkModels(root, name === 'physics' ? 0 : name === 'figure' ? 8 : 4)
      } finally {
        rmSync(root, { recursive: true, force: true })
      }
    },
    60000,
  )

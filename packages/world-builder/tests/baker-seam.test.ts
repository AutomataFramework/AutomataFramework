import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bakeDigest, readRgba } from '@automataframework/3d/bake'
import { readBuiltScene, readLightField } from '@automataframework/3d/scene'
import { bake } from '../../../scripts/characterization/bakes.ts'
import { coarseBakeProfile, galleryProfile, prepareCrate } from '../../../scripts/environment-examples.ts'
import { buildEnvironment, typescriptBaker } from '../src/index.ts'
import { environmentLight } from '../src/commands/light.ts'
import { project } from './bake-example.ts'
import { retain } from './bake-examples.ts'

const root = resolve(import.meta.dirname, '../../..')
const files = ['geometry.bin', 'light.bin', 'report.json', 'scene.json']
test('environment light keeps a replayable AFLB job only on request', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'bake-job-'))
  try {
    const cwd = project(directory, 'sectors')
    const id = 'hall'
    const io = { cwd, say() {} }
    expect(buildEnvironment(cwd, id, coarseBakeProfile).ok).toBe(true)
    const folder = join(cwd, 'public/built', id)
    const out = join(folder, 'bake')
    const final = readFileSync(join(folder, 'light.bin'))
    expect((await environmentLight.run({ id }, io)).ok).toBe(true)
    expect(existsSync(out)).toBe(false)
    await retain(cwd, id)
    expect(readdirSync(out).toSorted()).toEqual(files)
    expect(readFileSync(join(folder, 'light.bin')).equals(final)).toBe(true)
    const scene = join(out, 'scene.json')
    const geometry = join(out, 'geometry.bin')
    const metadata = JSON.parse(readFileSync(scene, 'utf8'))
    const field = readLightField(final)
    expect(metadata.format).toBe(1)
    expect(metadata.settings).toMatchObject(coarseBakeProfile)
    expect(metadata.probes.length).toBeGreaterThan(0)
    expect(metadata.layout.length).toBeGreaterThan(0)
    const raw = readFileSync(join(out, 'light.bin'))
    let offset = 0
    for (const { region, width, height } of metadata.layout) {
      const { pixels } = readRgba(field.lightmaps![region]!)
      expect(pixels.length).toBe(width * height * 4)
      const values = new Float32Array(raw.buffer, raw.byteOffset + offset, pixels.length)
      expect(values.every((channel, index) => channel === Math.fround(pixels[index]! / 255))).toBe(true)
      offset += values.byteLength
    }
    expect(raw.subarray(offset).equals(final.subarray(0, raw.length - offset))).toBe(true)
    const bytes = readFileSync(geometry)
    const { meshes } = readBuiltScene(readFileSync(join(folder, 'shell.glb')))
    const count = meshes.reduce((sum, mesh) => sum + mesh.positions.length / 3, 0)
    expect(bytes.toString('ascii', 0, 4)).toBe('AFLB')
    expect([4, 8, 12, 16, 20].map((start) => bytes.readUInt32LE(start))).toEqual([
      1,
      count,
      count,
      count / 3,
      meshes.length,
    ])
    expect(bytes.length).toBe(24 + 36 * count + (2 * count) / 3)
    let first = 0
    for (const [slot, mesh] of meshes.entries()) {
      const length = mesh.positions.length / 3
      const material = metadata.names.indexOf(mesh.material ?? null)
      expect(metadata.ranges[slot]).toMatchObject({ first, length, material, owner: mesh.owner })
      function check(values: Float32Array, start: number) {
        expect(values.every((value, index) => Object.is(value, bytes.readFloatLE(24 + 4 * (start + index))))).toBe(true)
      }
      check(mesh.positions, 3 * first)
      check(mesh.normals, 3 * (count + first))
      check(mesh.lightmapUV, 6 * count + 2 * first)
      for (let vertex = first; vertex < first + length; vertex++)
        expect(bytes.readUInt32LE(24 + 32 * count + 4 * vertex)).toBe(vertex)
      for (let face = first / 3; face < (first + length) / 3; face++)
        expect(bytes.readUInt16LE(24 + 36 * count + 2 * face)).toBe(material)
      first += length
    }
    const job = { scene, geometry, out: join(directory, 'replay'), threads: 3, seed: 7 }
    const report = await typescriptBaker.bake(job)
    expect(typescriptBaker.name).toBe('typescript')
    expect(report).toMatchObject({ baker: 'typescript', digest: bakeDigest(raw), bounces: 2, warnings: [] })
    expect(report.seconds).toBeGreaterThanOrEqual(0)
    expect(report.rays).toBeGreaterThan(0)
    expect(report.version.length).toBeGreaterThan(0)
    expect(JSON.parse(readFileSync(join(job.out, 'report.json'), 'utf8'))).toEqual(report)
    expect(readFileSync(join(job.out, 'light.bin')).equals(raw)).toBe(true)
    expect((await typescriptBaker.bake({ ...job, seed: 22 })).digest).not.toBe(report.digest)
    for (const index of [0, 4, 8, 24, bytes.length - 1]) {
      const damaged = Buffer.from(bytes)
      damaged[index]! ^= 1
      writeFileSync(geometry, damaged)
      // oxlint-disable-next-line no-await-in-loop -- each case replaces the same geometry file.
      await expect(typescriptBaker.bake(job)).rejects.toThrow('Mismatched bake files')
    }
    writeFileSync(geometry, bytes.subarray(0, 24))
    metadata.sources.assets = 1
    writeFileSync(scene, JSON.stringify(metadata))
    await expect(typescriptBaker.bake(job)).rejects.toThrow('Mismatched bake files.')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)

test('all light digests and stamps match, and Node and Bun replay five examples byte for byte', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'example-jobs-'))
  try {
    const snapshot = (name: string) =>
      JSON.parse(readFileSync(join(root, 'tests/characterization', name + '.snap'), 'utf8'))
    const digests = snapshot('digests')
    const stamps = snapshot('stamps')
    const paths = Object.keys(digests).filter((path) => path.endsWith('/light.bin'))
    expect(paths.length).toBeGreaterThanOrEqual(15)
    const replayPaths = [
      'sectors/built/hall/light.bin',
      'tinted-glass/built/gallery/light.bin',
      'corners/built/cove/light.bin',
      'coplanar/built/inlay/light.bin',
      'props/built/courtyard/light.bin',
    ]
    expect(paths).toEqual(expect.arrayContaining(replayPaths))
    const outputs = new Map<string, Buffer>()
    for (const path of paths) {
      const [name, , id] = path.split('/')
      const cwd = join(directory, name!)
      if (name === 'props') prepareCrate(cwd)
      else {
        const profile = name === 'tinted-glass' ? galleryProfile : coarseBakeProfile
        expect(buildEnvironment(project(directory, name!), id, profile).ok, path).toBe(true)
      }
      const folder = join(cwd, 'public/built', id!)
      const file = join(folder, 'light.bin')
      const original = readFileSync(file)
      expect(bake(path, original), path).toEqual({ digest: digests[path], stamps: stamps[path] })
      if (!replayPaths.includes(path)) continue
      // oxlint-disable-next-line no-await-in-loop -- keep only one set of atlas buffers in flight.
      await retain(cwd, id!)
      expect(readFileSync(file).equals(original), path).toBe(true)
      outputs.set(file, original)
      for (const filename of ['scene.json', 'geometry.bin', 'light.bin']) {
        const target = join(folder, 'bake', filename)
        outputs.set(target, readFileSync(target))
      }
      rmSync(join(folder, 'bake'), { recursive: true })
      rmSync(file)
    }
    execFileSync('node', [join(import.meta.dirname, 'bake-examples.ts'), directory, ...replayPaths], { cwd: root })
    for (const [path, bytes] of outputs) expect(readFileSync(path).equals(bytes), path).toBe(true)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 120000)

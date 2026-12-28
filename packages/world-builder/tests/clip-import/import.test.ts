import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalFiles, memoryFolder } from '@automataframework/core'
import { figureKinds, readGlb, readClips } from '@automataframework/3d/scene'
import { bakeDigest } from '@automataframework/3d/bake'
import { clipImport } from '../../src/clip-import/command.ts'
import { args, bakeWalk, checked, credit, json, output, project, sourceMap, walk } from './walk.ts'
import { body, fixture } from './engines.ts'

const model = body(args.template)
const recorded = readFileSync(fixture)
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
const readTracks = (bytes: Uint8Array) => checked(readClips(checked(readGlb('walk', bytes)), 'walk'))[0]!.channels

test('Node and Bun each reproduce the committed walk byte for byte', async () => {
  const expected = bakeDigest(recorded)
  const script = join(import.meta.dirname, 'engines.ts')
  for (const runtime of ['node', 'bun'])
    expect(execFileSync(runtime, [script], { encoding: 'utf8' }).trim()).toBe(expected)
  const files = await bakeWalk(model)
  const snapshot = () =>
    Promise.all([output, 'public/content/walk.json', 'public/automata.json'].map((path) => files.read(path)))
  const first = await snapshot()
  expect(recorded.equals(first[0]!)).toBe(true)
  checked(await clipImport.run(args, { files, say() {} }))
  expect(await snapshot()).toEqual(first)
  const clip = decode(first[1]!)
  const manifest = decode(first[2]!)
  expect(canonicalFiles({ 'automata.json': manifest, 'content/walk.json': clip }, figureKinds)).toEqual({})
  expect(JSON.parse(clip)).toEqual({
    format: 1,
    id: 'walk',
    uid: expect.any(String),
    kind: 'clip3D',
    source: { model: 'walk-motion', clip: 'walk' },
    framesPerSecond: 60,
    loop: true,
    markers: [],
  })
  expect(JSON.parse(manifest).assets.at(-1)).toMatchObject({
    id: 'walk-motion',
    path: 'models/clips/walk.glb',
    kind: 'model3D',
  })
}, 30000)

test('the GLB carries the original credit, exact input digests and quantized, continuous tracks', () => {
  const { line, ...details } = credit
  const data = JSON.parse(recorded.subarray(20, 20 + recorded.readUInt32LE(12)).toString())
  expect(data.asset).toEqual({
    version: '2.0',
    copyright: line,
    extras: {
      automataClip: {
        format: 1,
        ...details,
        sourceDigest: bakeDigest(walk),
        frames: [1, 33],
        template: args.template,
        templateDigest: bakeDigest(model),
      },
    },
  })
  expect(data.nodes[0].name).toBe('pelvis')
  const channels = readTracks(recorded)
  expect(channels.map(({ path }) => path)).toEqual(['rotation', 'translation', ...Array(6).fill('rotation')])
  for (const { path, times, values } of channels) {
    const size = path === 'rotation' ? 4 : 3
    const steps = size === 4 ? 32767 : 10000
    expect(times.length).toBe(33)
    expect(values.slice(-size)).toEqual(values.slice(0, size))
    expect(values.every((v) => v === Math.fround(Math.round(v * steps) / steps))).toBe(true)
    if (size === 4) {
      expect(values[3]!).toBeGreaterThanOrEqual(0)
      for (let offset = 4; offset < values.length; offset += 4) {
        const q = values.subarray(offset, offset + 4)
        expect(Math.hypot(...q)).toBeCloseTo(1, 4)
        expect(q.reduce((sum, v, i) => sum + v * values[offset - 4 + i]!, 0)).toBeGreaterThanOrEqual(0)
      }
    }
  }
})

test('a cut removes the travel line, preserves bob and blends the last eight keys by eighths', async () => {
  const files = memoryFolder(project(model))
  async function positions(root: 'inPlace' | 'travel', loop: boolean) {
    checked(await clipImport.run({ ...args, frames: '5:21', root, loop }, { files, say() {} }))
    return readTracks(await files.read(output))[1]!.values
  }
  const travel = await positions('travel', false)
  const still = await positions('inPlace', false)
  const loop = await positions('travel', true)
  expect(still.length).toBe(17 * 3)
  expect(travel[2]! - still[2]!).toBeCloseTo(0.08 * 0.9728, 4)
  expect(travel.at(-1)! - travel[2]!).toBeCloseTo(0.32 * 0.9728, 4)
  expect(still.at(-1)).toBe(still[2])
  expect(still[1]).toBe(travel[1])
  expect(still[1]! - still[13]!).toBeCloseTo(0.0097, 4)
  expect(loop.slice(0, 27)).toEqual(travel.slice(0, 27))
  for (let index = 1; index <= 8; index++) {
    const offset = (8 + index) * 3 + 2
    expect(Math.abs(loop[offset]! - (travel[offset]! * (8 - index) + travel[2]! * index) / 8)).toBeLessThan(0.00011)
  }
})

test('bad credit, map, cut and malformed BVH leave the whole project untouched', async () => {
  const base = project(model)
  const { changes, licenceUrl, ...rest } = credit
  const rejected = async (path: string, bytes: Uint8Array, message: RegExp, frames: string = args.frames) => {
    const files = memoryFolder({ ...base, [path]: bytes })
    const result = await clipImport.run({ ...args, frames }, { files, say() {} })
    if (result.ok) throw Error('Imported invalid motion')
    expect(result.problems[0]!.message).toMatch(message)
    expect(files.writes).toBe(0)
  }
  await rejected(args.credit, json({ ...credit, licence: 'CC-BY-NC-4.0' }), /licence/)
  await rejected(args.credit, json({ ...rest, changes }), /licenceUrl/)
  await rejected(args.credit, json({ ...rest, licenceUrl }), /changes/)
  await rejected(args.credit, json({ ...credit, line: ' ' }), /line/)
  await rejected(args.map, json({ hips: 'Missing' }), /root/)
  await rejected(args.map, json({ ...sourceMap, rightFoot: 'LeftFoot' }), /different/)
  await rejected('public/content/walk.json', json({ id: 'other' }), /overwrite/)
  await rejected(args.file, base[args.file], /frame range/, '0:4')
  await rejected(args.file, base[args.file], /frame range/, '4:34')
  await rejected(args.file, new Uint8Array(), /HIERARCHY/)
})

test('a custom template uses its bone map and accepts both MIT and CC0 captures with zero root offset', async () => {
  const base = project(model)
  const manifest = JSON.parse(decode(base['public/automata.json']))
  manifest.content[0].kind = 'baseFigureTemplate3D'
  const template = {
    id: args.template,
    kind: 'baseFigureTemplate3D',
    model: 'body',
    boneMap: { hips: 'pelvis', leftFoot: 'foot_l' },
  }
  const run = async (licence: string) => {
    const files = memoryFolder({
      ...base,
      'public/automata.json': json(manifest),
      'public/figure.json': json(template),
      [args.credit]: json({ ...credit, licence }),
      [args.file]: new TextEncoder().encode(walk.replace('OFFSET 0 100 0', 'OFFSET 0 0 0')),
    })
    checked(await clipImport.run({ ...args, frames: '1:1', loop: false }, { files, say() {} }))
    const tracks = readTracks(await files.read(output))
    expect(tracks.map(({ path }) => path)).toEqual(['rotation', 'translation', 'rotation'])
    expect(tracks[1]!.values[1]).toBeCloseTo(0.9728, 4)
  }
  await run('MIT')
  await run('CC0-1.0')
})

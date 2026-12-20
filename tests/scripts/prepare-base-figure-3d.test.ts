import { test, expect, afterAll } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  clipLayer3D,
  compose3D,
  poseFigure3D,
  readGlb3D,
  readSkin3D,
  remapJoints3D,
  transform3D,
} from '@automataframework/3d/scene'
import { bakeModel3D } from '@automataframework/3d/bake'
import { figure, root, wave } from '../../packages/3d/tests/fixtures/pose-numbers/pose.ts'
import { bendyHeavy, bendyHeavyMoving, bendyFull87, checked } from '../../packages/3d/tests/lib/figure-fixture.ts'
import { glb } from '../../packages/3d/tests/lib/glb.ts'
import { greyScan, jpeg, type Unsupported } from '../../packages/build-3d/tests/fixture.ts'
import { readPng } from '../../packages/3d/src/features/png/read.ts'

const directory = mkdtempSync(join(tmpdir(), 'prepare-'))
afterAll(() => rmSync(directory, { recursive: true, force: true }))
function run(bytes: Buffer, name: string, args: string[] = [], runtime = 'node') {
  writeFileSync(join(directory, 'source.glb'), bytes)
  return spawnSync(runtime, [resolve('scripts/prepare-base-figure-3d.ts'), 'source.glb', name, ...args], {
    cwd: directory,
    encoding: 'utf8',
  })
}
function prepared(bytes: Buffer, name: string, args: string[] = [], runtime = 'node') {
  const result = run(bytes, name, args, runtime)
  expect(result.stderr).toBe('')
  expect(result.status).toBe(0)
  return readFileSync(join(directory, name))
}
function points({ model, rig, clips }: ReturnType<typeof figure>, ticks?: number) {
  const matrices: number[] = []
  if (ticks === undefined) poseFigure3D(rig, [], compose3D({ x: 0, y: 0, z: 0 }), matrices)
  else poseFigure3D(rig, [clipLayer3D(clips, [{ ...wave, ticks }])], root, matrices)
  const mapping = checked(remapJoints3D(rig, model, 'Figure'))
  const { joints, weights } = checked(readSkin3D(model, 'Figure')).primitives[0]!
  const positions = model.meshes[0]!.positions
  const output: number[] = []
  for (let index = 0; index < positions.length / 3; index++) {
    const point = { x: positions[index * 3]!, y: positions[index * 3 + 1]!, z: positions[index * 3 + 2]! }
    const sum = [0, 0, 0]
    for (let slot = index * 4; slot < index * 4 + 4; slot++) {
      const start = mapping[joints[slot]!]! * 16
      const { x, y, z } = transform3D(new Float32Array(matrices.slice(start, start + 16)), point)
      for (const [axis, value] of [x, y, z].entries()) sum[axis] = sum[axis]! + value * weights[slot]!
    }
    output.push(...sum)
  }
  return output
}
test('BASE-2 preserves Wave and every skinned point while folding root into pelvis', () => {
  const input = bendyHeavy()
  input.source.nodes.push({ name: 'unused', translation: [1, 2, 3] })
  input.source.buffers.push({ byteLength: 4 })
  input.source.images.push(input.source.images[0]!)
  Object.assign(input.source.asset, { generator: 'unused', extras: { private: true } })
  const bytes = glb(input)
  const output = prepared(bytes, 'heavy.glb')
  expect(output.equals(prepared(bytes, 'again.glb'))).toBe(true)
  input.source.buffers.pop()
  const before = figure(glb(input)),
    after = figure(output)
  expect(before.rig.joints).toHaveLength(31)
  expect(after.rig.joints).toHaveLength(7)
  expect(after.model.source.nodes).toHaveLength(8)
  expect(after.model.source.images).toHaveLength(1)
  expect(after.model.source.nodes.find((node) => node.name === 'pelvis')?.translation).toEqual([0, 0.5, 0])
  expect(after.rig.joints[0]!.parent).toBe(-1)
  const json = output.toString('utf8', 20, 20 + output.readUInt32LE(12))
  expect(json).not.toMatch(/copyright|generator|extras|unused|"root"|ik_hand_r/)
  expect(Buffer.from(after.model.meshes[0]!.material.texture!.bytes).readUInt32BE(16)).toBe(2048)
  function channels(data: typeof before) {
    return data.raw[0]!.channels.map((channel) => ({
      times: channel.times,
      values: data === before && channel.path === 'scale' ? channel.values.map((value) => value * 0.5) : channel.values,
      path: channel.path,
      step: channel.step,
      node: data.model.source.nodes[channel.node]!.name,
    }))
  }
  expect(channels(after)).toEqual(
    channels(before).filter((channel) => !['root', 'ik_hand_r'].includes(String(channel.node))),
  )
  for (const ticks of [0, 30, 45]) {
    const expected = points(before, ticks)
    const actual = points(after, ticks)
    expect(actual).toHaveLength(expected.length)
    expect(Math.max(...actual.map((value, index) => Math.abs(value - expected[index]!)))).toBeLessThanOrEqual(1 / 65536)
  }
}, 30000)

test('BASE-2 prunes the 87-joint rig and passes the complete gate after baking', () => {
  const output = prepared(glb(bendyFull87()), 'full.glb', ['--height', '1.64'])
  const after = figure(output)
  expect(after.rig.joints).toHaveLength(63)
  const vertical = points(after).filter((_, index) => index % 3 === 1)
  expect(Math.max(...vertical) - Math.min(...vertical)).toBeCloseTo(1.64, 5)
  checkBaked(output, 'full')
}, 20000)

function checkBaked(output: Buffer, name: string) {
  writeFileSync(
    join(directory, name + '.splat.glb'),
    checked(
      bakeModel3D(name + '.glb', output, {
        seed: 1,
        count: 20000,
        density: { face: 4, hands: 3 },
        names: { names: 'humanoid' },
      }),
    ),
  )
  const gate = spawnSync('node', [resolve('scripts/check-base-figure-3d.ts'), name + '.glb'], {
    cwd: directory,
    encoding: 'utf8',
  })
  expect(gate.stderr).toBe('')
  expect(gate.status).toBe(0)
}

test('BASE-2 moving root fails before writing', () => {
  const result = run(glb(bendyHeavyMoving()), 'refused.glb')
  expect(result.status).toBe(1)
  expect(result.stderr.trim()).toBe(
    'Wave moves root, which no point weighs, and pelvis sits under it. Key that motion on pelvis and export again.',
  )
  expect(existsSync(join(directory, 'refused.glb'))).toBe(false)
})

function heavyJpeg(bytes: Uint8Array) {
  const input = bendyFull87()
  const { source } = input
  source.animations = []
  const image = source.images[0]!
  const view = source.bufferViews[image.bufferView]!
  view.byteLength = bytes.length
  input.binary = Buffer.concat([
    input.binary.subarray(0, view.byteOffset),
    bytes,
    Buffer.alloc((4 - (bytes.length % 4)) % 4),
  ])
  source.buffers[0]!.byteLength = input.binary.length
  image.mimeType = 'image/jpeg'
  Object.assign(source.asset, { generator: 'Fixture', copyright: 'Fixture', extras: { note: 'discard' } })
  for (const item of [source.materials[0], source.nodes[0], source.meshes[0], image])
    Object.assign(item!, { name: 'Fixture_generator', extras: { note: 'discard' } })
  // Four units in the position accessor, exactly one after the armature and inverse binds.
  const position = source.accessors[0]!
  const start = source.bufferViews[position.bufferView]!.byteOffset
  const low = Math.fround(position.min![1]!)
  const extent = Math.fround(position.max![1]!) - low
  for (let offset = start + 4; offset < start + position.count * 12; offset += 12)
    input.binary.writeFloatLE(((input.binary.readFloatLE(offset) - low) * 4) / extent - 2, offset)
  position.min![1] = -2
  position.max![1] = 2
  Object.assign(source.nodes[1]!, {
    scale: [0.125, 0.125, 0.125],
    rotation: [0, 1, 0, 0],
    translation: [0.25, 0.5, -0.125],
  })
  return glb(input)
}

test('RST-4, RST-5 and RST-91 prepare a metre-scale figure identically across runtimes', () => {
  // Repeat four eight-pixel blocks (grey, grey, white, grey) across every row.
  const entropy = Buffer.alloc(512 * 128 * 6, Buffer.from([0, 8, 255, 0, 32, 0]))
  const input = heavyJpeg(greyScan(4096, 4096, entropy))
  const source = checked(readGlb3D('source.glb', input))
  const original = checked(readSkin3D(source, 'source.glb'))
  expect(original.joints).toHaveLength(87)
  const height = 1.76
  const args = ['--height', String(height)]
  const files = new Set(readdirSync(directory))
  const output = prepared(input, 'standing.glb', args)
  expect(output.equals(prepared(input, 'repeat.glb', args))).toBe(true)
  expect(output.equals(prepared(input, 'other.glb', args, 'bun'))).toBe(true)
  expect(readFileSync(join(directory, 'source.glb')).equals(input)).toBe(true)
  expect(new Set(readdirSync(directory))).toEqual(
    new Set([...files, 'standing.glb', 'repeat.glb', 'other.glb', 'source.glb']),
  )
  const json = output.toString('utf8', 20, 20 + output.readUInt32LE(12))
  expect(json).not.toMatch(/generator|extras|discard|copyright|Armature|"root"|twist_|ik_hand/)
  const document = JSON.parse(json)
  expect([
    document.meshes[0].name,
    document.nodes[0].name,
    document.materials[0].name,
    document.images[0].name,
  ]).toEqual(['body', 'body', 'skin', 'skin'])
  const after = figure(output)
  const skin = checked(readSkin3D(after.model, 'standing.glb'))
  expect(skin.joints).toHaveLength(63)
  expect(after.model.source.nodes).toHaveLength(64)
  expect(skin.joints[0]).toMatchObject({ name: 'pelvis', parent: -1, ancestors: [] })
  for (const joint of skin.joints) {
    const before = original.joints.find((entry) => entry.name === joint.name)!
    expect(joint.inverseBind).toEqual(
      before.inverseBind.map((value, index) => (index >= 12 && index <= 14 ? value * height : value)),
    )
  }
  const actual = points(after)
  const expected = source.meshes[0]!.positions.map(
    (value, index) => height * ([0.25, 0.5, -0.125][index % 3]! + (index % 3 === 1 ? value : -value) / 4),
  )
  expect(actual).toHaveLength(expected.length)
  expect(Math.max(...actual.map((value, index) => Math.abs(value - expected[index]!)))).toBeLessThanOrEqual(1 / 65536)
  const vertical = actual.filter((_, index) => index % 3 === 1)
  expect(Math.max(...vertical) - Math.min(...vertical)).toBeCloseTo(height, 5)
  const texture = after.model.meshes[0]!.material.texture!
  expect(texture.mimeType).toBe('image/png')
  expect(texture.bytes[25]).toBe(2)
  const { width, height: rows, rgb } = readPng(texture.bytes)
  expect([width, rows]).toEqual([2048, 2048])
  const start = 3 * (256 * width + 256)
  expect([0, 8, 9].map((offset) => rgb[start + offset * 3])).toEqual([128, 128, 255])
  checkBaked(output, 'standing')
}, 60000)

test('RST-91 refuses unsupported embedded JPEGs with the fix before writing', () => {
  const unsupported: Unsupported[] = ['progressive', '12-bit', 'arithmetic-coded', 'CMYK', 'YCCK']
  for (const reason of unsupported) {
    const result = run(heavyJpeg(jpeg('4:4:4', 0, reason)), 'unsupported.glb')
    expect(result.status).toBe(1)
    expect(result.stderr.trim()).toBe(`This JPEG is ${reason}, so save it as an 8-bit baseline RGB JPEG or a PNG.`)
    expect(existsSync(join(directory, 'unsupported.glb'))).toBe(false)
  }
}, 20000)

import { test, expect, afterAll } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { clipLayer3D, poseFigure3D, readSkin3D, remapJoints3D, transform3D } from '@automataframework/3d/scene'
import { bakeModel3D } from '@automataframework/3d/bake'
import { figure, root, wave } from '../../packages/3d/tests/fixtures/pose-numbers/pose.ts'
import { bendyHeavy, bendyHeavyMoving, bendyFull87, checked } from '../../packages/3d/tests/lib/figure-fixture.ts'
import { glb } from '../../packages/3d/tests/lib/glb.ts'

const directory = mkdtempSync(join(tmpdir(), 'prepare-'))
afterAll(() => rmSync(directory, { recursive: true, force: true }))
function run(bytes: Buffer, name: string) {
  writeFileSync(join(directory, 'source.glb'), bytes)
  return spawnSync('node', [resolve('scripts/prepare-base-figure-3d.ts'), 'source.glb', name], {
    cwd: directory,
    encoding: 'utf8',
  })
}
function prepared(bytes: Buffer, name: string) {
  const result = run(bytes, name)
  expect(result.stderr).toBe('')
  expect(result.status).toBe(0)
  return readFileSync(join(directory, name))
}
function points({ model, rig, clips }: ReturnType<typeof figure>, ticks: number) {
  const matrices: number[] = []
  poseFigure3D(rig, [clipLayer3D(clips, [{ ...wave, ticks }])], root, matrices)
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
  expect(after.model.source.nodes).toHaveLength(9)
  expect(after.model.source.images).toHaveLength(1)
  expect(after.model.source.nodes.find((node) => node.name === 'pelvis')?.translation).toEqual([0, 1, 0])
  expect(after.rig.joints[0]!.parent).toBe(-1)
  const json = output.toString('utf8', 20, 20 + output.readUInt32LE(12))
  expect(json).not.toMatch(/copyright|generator|extras|unused|"root"|ik_hand_r/)
  expect(Buffer.from(after.model.meshes[0]!.material.texture!.bytes).readUInt32BE(16)).toBe(2048)
  function channels(data: typeof before) {
    return data.raw[0]!.channels.map((channel) => ({
      times: channel.times,
      values: channel.values,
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
  const output = prepared(glb(bendyFull87()), 'full.glb')
  expect(figure(output).rig.joints).toHaveLength(63)
  writeFileSync(
    join(directory, 'full.splat.glb'),
    checked(
      bakeModel3D('full.glb', output, {
        seed: 1,
        count: 20000,
        density: { face: 4, hands: 3 },
        names: { names: 'humanoid' },
      }),
    ),
  )
  const gate = spawnSync('node', [resolve('scripts/check-base-figure-3d.ts'), 'full.glb'], {
    cwd: directory,
    encoding: 'utf8',
  })
  expect(gate.stderr).toBe('')
  expect(gate.status).toBe(0)
}, 20000)

test('BASE-2 moving root fails before writing', () => {
  const result = run(glb(bendyHeavyMoving()), 'refused.glb')
  expect(result.status).toBe(1)
  expect(result.stderr.trim()).toBe(
    'Wave moves root, which no point weighs, and pelvis sits under it. Key that motion on pelvis and export again.',
  )
  expect(existsSync(join(directory, 'refused.glb'))).toBe(false)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshot, restore } from '@automataframework/core'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { compileSectors3D, type SectorsPlan3D } from '../../build-3d/src/index.ts'
import { floorAt } from '../../build-3d/src/features/plan-compile/compile.ts'
import plan from '../../examples-3d/pose/public/content/course.json' with { type: 'json' }
import expected from './walk.json' with { type: 'json' }
import { numbers, walker } from './walk.ts'
const bytes = readFileSync(new URL('../../base-3d/models/automata-boy.glb', import.meta.url))
test('RST-36 every tick matches the committed walk', () => {
  const samples = numbers(bytes)
  assert.equal(samples.length, 240)
  samples.flat().forEach((n, i) => assert.ok(Object.is(n, expected[Math.floor(i / 3)]![i % 3]), String(i)))
})
test('RST-36 play imports use portable arithmetic and no platform globals', () => {
  const seen = new Set<string>()
  function visit(path: string) {
    if (seen.has(path)) return
    seen.add(path)
    const source = readFileSync(path, 'utf8')
    assert.doesNotMatch(source, /node:|\b(?:document|window|navigator)\b|\bMath\.(?!(?:sqrt|floor)\b)/)
    for (const match of source.matchAll(/^(?:import|export) (?!type\b)[^']*from '(\.[^']+)'/gm))
      visit(resolve(dirname(path), match[1]!))
  }
  visit(resolve(import.meta.dirname, '../src/index.ts'))
  assert.ok(seen.size >= 8)
})
test('RST-40 stance stays locked on the deck and legs reach the ramp and steps', () => {
  const built = compileSectors3D(plan as SectorsPlan3D)
  assert.ok(built.ok)
  const ground = ({ x, z }: { x: number; z: number }) =>
    floorAt(
      built.value.sectors.find((s) => x < s.loop2D[1]![0])!,
      [x, z],
    )
  const { intent, feet, rig, joint, step, close } = walker(bytes, ground)
  intent.facing3D = intent.travel3D = { x: 1, y: 0, z: 0 }
  intent.speed = 1
  const counts = [0, 0]
  const landings = new Map<string, number[]>()
  for (let tick = 0; tick < 720; tick++) {
    intent.phase = tick / 60
    const x = 1 + intent.phase,
      z = 5
    intent.position3D = { x, y: ground({ x, z }), z }
    step()
    for (const side of ['Left', 'Right']) {
      const foot = side === 'Left' ? feet.left : feet.right
      if (!foot.down) {
        landings.delete(side)
        continue
      }
      const [a, b, c] = joint('foot' + side) as [number, number, number]
      const first = landings.get(side)
      if (first) assert.ok(Math.hypot(a - first[0]!, b - first[1]!, c - first[2]!) < 0.005, 'stance drift at ' + tick)
      else landings.set(side, [a, b, c])
      const sole = b - rig.joints.find((j) => j.name === 'foot' + side)!.bind[13]!
      assert.ok(Math.hypot(a - foot.plant3D.x, c - foot.plant3D.z) < 0.005, String(tick))
      assert.ok(Math.abs(sole - ground(foot.plant3D)) < 0.01, String(tick))
      assert.ok(joint('hips')[1]! > sole + 0.5)
      if (feet.left.down && feet.right.down) {
        if (x > 5 && x < 9) counts[0]!++
        if (x > 10) counts[1]!++
      }
    }
  }
  assert.ok(counts.every((n) => n > 10))
  close()
})
test('eight gestures drive distinct poses and preserve finite joint matrices', () => {
  const poses = new Set()
  const { intent, step, matrices, close } = walker(bytes)
  intent.breath = intent.idle = 0
  for (const kind of ['wave', 'point', 'reach', 'guard', 'balance', 'recoil', 'fall', 'recover'] as const) {
    intent.action = { kind, progress: 0.36 }
    step()
    assert.ok(matrices.every(Number.isFinite))
    poses.add(JSON.stringify(matrices))
  }
  assert.equal(poses.size, 8)
  close()
})

test('restoring a mid-stride JSON save repeats the next pose', () => {
  const { world, step, intent, close } = walker(bytes)
  intent.phase = 0.24
  intent.speed = 1
  intent.action = { kind: 'guard', progress: 0.5 }
  step()
  const saved = JSON.stringify(snapshot(world))
  step()
  const next = JSON.stringify(snapshot(world))
  assert.deepEqual(restore(world, JSON.parse(saved)), { ok: true })
  step()
  assert.equal(JSON.stringify(snapshot(world)), next)
  close()
})

test('run has a flight phase and both hands can reach and grip independently', () => {
  const { intent, step, feet, close, joint, matrices, rig } = walker(bytes)
  intent.phase = 0.45
  intent.speed = 3.4
  intent.left.target3D = { x: 0.22, y: 1.27, z: 0.26 }
  intent.right.target3D = { x: -0.22, y: 1.27, z: 0.26 }
  intent.face.mouth = 0.7
  intent.face.brows = 0.4
  intent.idle = intent.breath = 0
  step()
  assert.ok(!feet.left.down && !feet.right.down)
  assert.equal(feet.face.mouth, 0.7)
  assert.equal(feet.face.brows, 0.4)
  const finger = (side: string) => {
    const start = rig.joints.findIndex((j) => j.name === 'index_02_' + side) * 16
    return matrices.slice(start, start + 16)
  }
  const left = finger('l'),
    right = finger('r')
  intent.left.grip = 1
  step()
  assert.notDeepEqual(left, finger('l'))
  assert.deepEqual(right, finger('r'))
  for (const side of ['Left', 'Right']) {
    const [x, y, z] = joint('hand' + side) as [number, number, number]
    assert.ok(Math.hypot(x - (side === 'Left' ? 0.22 : -0.22), y - 1.27, z - 0.26) < 0.001)
  }
  close()
})

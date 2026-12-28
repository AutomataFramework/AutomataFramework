import { automataBase } from '@automataframework/base-figures'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshot, restore } from '@automataframework/core'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { compileSectors, type SectorsPlan } from '../../world-builder/src/index.ts'
import { floorAt } from '../../world-builder/src/plan-compile/compile.ts'
import plan from '../../examples-3d/pose/public/content/course.json' with { type: 'json' }
import expected from './walk.json' with { type: 'json' }
import { transform } from '@automataframework/3d/scene'
import { advanceMotion } from '../src/index.ts'
import { grasp, props } from './fixtures/grip.ts'
import { numbers, walker } from './walk.ts'
const bytes = readFileSync(new URL('../../base-figures/' + automataBase[0].asset.path, import.meta.url))
test('both hands close each pad onto a ball, rod and box without penetration', () => {
  for (const base of automataBase) {
    const { rig, close } = walker(readFileSync(new URL('../../base-figures/' + base.asset.path, import.meta.url)))
    try {
      for (const hand of ['left', 'right'] as const)
        for (const [name, prop] of Object.entries(props)) {
          const { rotations, gaps } = grasp(rig, hand, prop)
          assert.deepEqual(grasp(rig, hand, prop).rotations, rotations)
          for (const gap of gaps) assert.ok(gap >= 0 && gap <= 0.002, [base.id, hand, name, gap].join(' '))
        }
    } finally {
      close()
    }
  }
})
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
  const built = compileSectors(plan as SectorsPlan)
  assert.ok(built.ok)
  const ground = ({ x, z }: { x: number; z: number }) =>
    floorAt(
      built.value.sectors.find((s) => x < s.loop2D[1]![0])!,
      [x, z],
    )
  const { intent, feet, matrices, rig, joint, step, close } = walker(bytes, ground)
  intent.facing3D = intent.travel3D = { x: 1, y: 0, z: 0 }
  intent.speed = 1
  const counts = [0, 0]
  const landings = new Map<string, number[]>()
  for (let tick = 0; tick < 720; tick++) {
    const x = 1 + tick / 60,
      z = 5
    if (!tick) intent.position3D = { x, y: 0, z }
    advanceMotion(intent, { x, y: ground({ x, z }), z })
    step()
    for (const side of ['Left', 'Right']) {
      const foot = side === 'Left' ? feet.left : feet.right
      if (!foot.down) {
        landings.delete(side)
        continue
      }
      const index = rig.joints.findIndex((j) => j.name === 'foot' + side)
      const bind = rig.joints[index]!.bind
      const leg = rig.joints.find((j) => j.name === 'upperLegLeft')!.bind[13]! - bind[13]!
      const phase = (intent.phase + 0.25 + (side === 'Left' ? 0 : 0.5)) % 1
      const edge = (phase < 0.6 * 0.21 ? -0.012 : 0.19) * leg
      const pivot = transform(new Float32Array(matrices.slice(index * 16, index * 16 + 16)), {
        x: bind[12]!,
        y: 0,
        z: bind[14]! + edge,
      })
      const sole = ground(foot.plant3D)
      const rise = ground({ x: foot.plant3D.x + 0.13, z: foot.plant3D.z }) - sole
      const slope = Math.abs(rise) < 0.06 ? Math.atan2(rise, 0.13) : 0
      const a = pivot.x - edge * Math.cos(slope),
        b = pivot.y - edge * Math.sin(slope),
        c = pivot.z
      const first = landings.get(side)
      if (first) assert.ok(Math.hypot(a - first[0]!, b - first[1]!, c - first[2]!) < 0.005, 'stance drift at ' + tick)
      else landings.set(side, [a, b, c])
      assert.ok(Math.hypot(a - foot.plant3D.x, c - foot.plant3D.z) < 0.005, String(tick))
      assert.ok(Math.abs(b - sole) < 0.01, String(tick))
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

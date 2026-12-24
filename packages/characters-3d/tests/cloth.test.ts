import { automataBase3D } from '@automataframework/base-3d'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import {
  createSimulationHost,
  recordPlay,
  newState,
  hashState,
  step,
  type Game,
  type Result,
} from '@automataframework/core'
import { bakeModel3D, bakeProblems3D } from '@automataframework/3d/bake'
import { readGlb3D, readSkin3D, readRig3D, readSplats3D, boneNames3D } from '@automataframework/3d/scene'
import { authorFigure3D, appearance3D, bindCloth3D } from '../src/author.ts'
import { secondaryMotion3D, type SecondaryNode3D } from '../src/draw.ts'
import { matrices, poses } from './poses.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}
const read = (path: string) => readFileSync(new URL(path, import.meta.url))
const options = { count: 20000, seed: 1, density: { face: 4, hands: 3 }, names: { names: 'humanoid' as const } }
const recipe = appearance3D(JSON.parse(read('../../examples-3d/figure/public/content/keeper.json').toString()))
function prepareOutfit() {
  const { bytes } = checked(authorFigure3D(recipe.base, recipe))
  const source = checked(readGlb3D('keeper.glb', bytes))
  const rig = checked(readRig3D(source, 'keeper.glb', boneNames3D('own')))
  const particles: SecondaryNode3D[] = JSON.parse(
    Buffer.from(bytes).toString('utf8', 20, 20 + Buffer.from(bytes).readUInt32LE(12)),
  ).extras.automataCloth
  const motion = secondaryMotion3D({ particles, rig, order: rig.joints.map((_, i) => i) })
  const rows = poses.map((pose) => {
    const transforms = matrices({ rig }, pose)
    return Float32Array.from(
      rig.joints.flatMap((_, i) =>
        Array.from({ length: 12 }, (_value, slot) => transforms[i * 16 + (slot % 4) * 4 + Math.floor(slot / 4)]!),
      ),
    )
  })
  return { source, bytes, motion, rows, particles, rig }
}
let cached: ReturnType<typeof prepareOutfit> | undefined
function outfit() {
  const value = (cached ??= prepareOutfit())
  value.motion.reset()
  return value
}
test(
  'RST-39 recorded play has identical hashes with motion on, off and reset every 60 ticks',
  { timeout: 60000 },
  () => {
    const { motion, rows } = outfit()
    const game: Game<{ actor: { pose: number } }> = {
      init: () => ({ actor: { pose: 0 } }),
      update(state, inputs) {
        if (inputs[0]!.down.length) state.game.actor.pose = (state.game.actor.pose + 1) % rows.length
        return state
      },
    }
    const own = createSimulationHost()
    try {
      const start = { players: 1, seed: 4 }
      const recording = recordPlay(game, start, undefined, own)
      const hashes = Array.from({ length: 180 }, (_, i) =>
        hashState(recording.push([{ down: i % 8 ? [] : ['turn'], sticks: {} }])),
      )
      const play = recording.finish()
      for (const mode of ['off', 'on', 'reset']) {
        let state = newState(game, start, own)
        for (const [count, inputs] of play.runs)
          for (let i = 0; i < count; i++) {
            state = step(game, state, inputs)
            if (mode === 'reset' && state.tick % 60 === 0) motion.reset()
            if (mode !== 'off') {
              const pose = rows[state.game.actor.pose]!
              const values = motion.step(pose, state.tick, 4)
              const before = values.slice()
              assert.ok(values.every(Number.isFinite))
              if (state.tick > 1 && !(mode === 'reset' && state.tick % 60 === 0)) assert.ok(values.some(Boolean))
              assert.deepEqual(motion.step(pose, state.tick, 0), before)
            }
            assert.deepEqual(Object.keys(state.game), ['actor'])
            assert.deepEqual(Object.keys(state.game.actor), ['pose'])
            assert.equal(typeof state.game.actor.pose, 'number')
            assert.equal(hashState(state), hashes[state.tick - 1])
          }
      }
    } finally {
      own.destroy()
    }
  },
)
test('RST-88 unbound bakes keep both base files byte for byte', { timeout: 60000 }, () => {
  for (const name of automataBase3D.map(({ id }) => id)) {
    const path = '../../base-3d/models/' + name
    assert.ok(read(path + '.splat.glb').equals(checked(bakeModel3D(name, read(path + '.glb'), options))))
  }
})
test('RST-43 and RST-88 bound splats follow their source triangle through ten poses', { timeout: 60000 }, () => {
  const { source, bytes, motion, rows } = outfit()
  const old = read('../../base-3d/' + automataBase3D[1].splat)
  const [issue] = bakeProblems3D('keeper.glb', bytes, old, options)
  assert.equal(
    issue!.message + ' ' + issue!.fix,
    'keeper.splat.glb is a format 1 bake and has no cloth. Run `automata bake` again.',
  )
  assert.equal(checked(readSplats3D('old', old)).splats[0]!.cloth, undefined)
  const baked = checked(bakeModel3D('keeper.glb', bytes, options))
  assert.deepEqual(bakeProblems3D('keeper.glb', bytes, baked, options), [])
  const splats = checked(readSplats3D('bake', baked)).splats[0]!.cloth!
  const { primitives } = checked(readSkin3D(source, 'keeper'))
  const corners = source.meshes.flatMap(({ indices }, part) =>
    indices.map((vertex) => ({ vertex, binding: primitives[part]!.cloth })),
  )
  for (const [tick, pose] of rows.slice(1).entries()) {
    const offsets = motion.step(pose, tick, 5)
    assert.ok(offsets.length <= 128 * 4)
    function sample(binding: NonNullable<(typeof primitives)[number]['cloth']>, vertex: number, axis: number) {
      let sum = 0
      for (let i = vertex * 4; i < vertex * 4 + 4; i++)
        sum += offsets[binding.joints[i]! * 4 + axis]! * binding.weights[i]!
      return sum
    }
    let maximum = 0
    for (let point = 0; point < options.count; point++) {
      const start = splats.triangles[point * 4]! * 3
      let squared = 0
      for (let axis = 0; axis < 3; axis++) {
        let expected = 0
        for (let i = 0; i < 3; i++) {
          const { binding, vertex } = corners[start + i]!
          if (binding) expected += splats.triangles[point * 4 + 1 + i]! * sample(binding, vertex, axis)
        }
        squared += (sample(splats, point, axis) - expected) ** 2
      }
      maximum = Math.max(maximum, Math.sqrt(squared))
    }
    assert.ok(maximum <= 1 / 65536, 'offset drift ' + maximum)
  }
})

test('RST-43 flexion reads both bone rows and ignores shared rotation', () => {
  const rig = { joints: outfit().rig.joints.slice(0, 2) }
  rig.joints[1] = { ...rig.joints[1]!, parent: 0 }
  const motion = secondaryMotion3D({
    rig,
    order: [1, 0],
    particles: [{ kind: 'flexion', joint: 0, direction: [0, 0, -1], gain: 0.03 }],
  })
  const rest = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
  const flat = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0]
  assert.equal(motion.step(new Float32Array([...flat, ...rest]), 0)[2], Math.fround(-0.03))
  assert.equal(Math.abs(motion.step(new Float32Array([...flat, ...flat]), 1)[2]!), 0)
  for (const [s, c] of [
    [1, 0],
    [0, -1],
  ] as const) {
    const parent = [c, 0, s, 2, 0, 1, 0, 0, -s, 0, c, 3]
    const child = [c, 0, -s, 2, 0, -1, 0, 0, -s, 0, -c, 3]
    const offset = motion.step(new Float32Array([...child, ...parent]), 2 + s)
    assert.ok(Math.abs(offset[0]! + s * 0.03) < 1e-8)
    assert.ok(Math.abs(offset[2]! + c * 0.03) < 1e-8)
  }
})
test('RST-118 one visit per node and rest on load, seek and reset', { timeout: 60000 }, () => {
  const { particles, rig, rows } = outfit()
  const visits = particles.map(() => 0)
  const nodes = new Proxy(particles, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/.test(key)) visits[Number(key)]!++
      return Reflect.get(target, key, receiver)
    },
  })
  const motion = secondaryMotion3D({ particles: nodes, rig, order: rig.joints.map((_, i) => i) })
  assert.deepEqual(
    new Set(particles.map((node) => (node.kind === 'spring' ? node.region : node.kind))),
    new Set(['soft', 'hair', 'hem', 'flexion']),
  )
  for (const tick of [0, 1, 40, 41, 42]) {
    if (tick === 42) motion.reset()
    visits.fill(0)
    const offsets = motion.step(rows[0]!, tick, 5)
    assert.equal(offsets.length, 512)
    assert.equal(offsets.some(Boolean), tick === 1 || tick === 41)
    motion.step(rows[0]!, tick, 5)
    assert.deepEqual(
      visits,
      particles.map(() => 1),
    )
  }
})
test('RST-118 a 129th node names the hair setting to lower', { timeout: 60000 }, () => {
  const { particles } = outfit()
  const full = structuredClone(recipe)
  full.hair.locks += (128 - particles.length) / 2
  const bytes = Buffer.from(checked(authorFigure3D(full.base, full)).bytes)
  assert.equal(JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))).extras.automataCloth.length, 128)
  full.hair.pieces = [
    {
      id: 'lock',
      width: 0.24,
      guide: [
        [0.3, 0.2, 0.4],
        [0.2, 0.1, 1.1],
        [-0.7, 0.25, 1.2],
        [-1, 0.63, 0.55],
      ],
    },
  ]
  const result = authorFigure3D(full.base, full)
  assert.ok(!result.ok)
  assert.equal(result.problems[0]!.message, 'Lower hair locks to stay within 128 secondary nodes.')
})

test('RST-118 a 129th node names the panel to resize', () => {
  const mesh = { positions: new Float32Array(), pins: [], joints: [], weights: [] }
  const panel = { ...recipe.outfit[0]!.panels[0]!, nu: 10, nv: 18 }
  const panels = [...Array.from({ length: 64 }, () => panel), { ...panel, id: 'sleeve' }]
  assert.throws(() => bindCloth3D({ ...mesh, rig: { joints: [] }, panels, free: [], coats: [], straps: [] }, mesh), {
    message: 'Lower nu or nv on panel sleeve to stay within 128 secondary nodes.',
  })
})
test('RST-43 springs keep moving at half rate and over a dropped frame', () => {
  const { particles, rig, rows } = outfit()
  const source = { particles, rig, order: rig.joints.map((_, i) => i) }
  const full = secondaryMotion3D(source),
    half = secondaryMotion3D(source)
  let previous = new Float32Array(512)
  for (let tick = 0; tick <= 60; tick++) {
    const expected = full.step(rows[0]!, tick, 1)
    if (tick % 2 && tick !== 1) continue
    const offsets = half.step(rows[0]!, tick, 1)
    assert.deepEqual(offsets, expected)
    if (tick) assert.notDeepEqual(offsets, previous)
    previous = offsets.slice()
  }
  assert.equal(half.step(rows[0]!, 1, 1).some(Boolean), false)
  assert.equal(half.step(rows[0]!, 9, 1).some(Boolean), true)
  assert.equal(half.step(rows[0]!, 18, 1).some(Boolean), false)
})

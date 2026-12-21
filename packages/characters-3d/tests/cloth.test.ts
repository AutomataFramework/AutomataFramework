import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import {
  createContext,
  provide,
  release,
  recordPlay,
  newState,
  hashState,
  step,
  type Game,
  type Result,
} from '@automataframework/core'
import { bakeModel3D, bakeProblems3D } from '@automataframework/3d/bake'
import { readGlb3D, readSkin3D, readRig3D, readSplats3D, boneNames3D } from '@automataframework/3d/scene'
import { authorFigure3D, appearance3D } from '../src/author.ts'
import { cloth3D } from '../src/draw.ts'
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
  const particles = JSON.parse(Buffer.from(bytes).toString('utf8', 20, 20 + Buffer.from(bytes).readUInt32LE(12))).extras
    .automataCloth
  const motion = cloth3D({ particles, rig, order: rig.joints.map((_, i) => i) })
  const rows = poses.map((pose) => {
    const transforms = matrices({ rig }, pose)
    return Float32Array.from(
      rig.joints.flatMap((_, i) =>
        Array.from({ length: 12 }, (_value, slot) => transforms[i * 16 + (slot % 4) * 4 + Math.floor(slot / 4)]!),
      ),
    )
  })
  return { source, bytes, motion, rows }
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
    const own = createContext()
    try {
      provide(own, () => {
        const start = { players: 1, seed: 4 }
        const recording = recordPlay(game, start)
        const hashes = Array.from({ length: 180 }, (_, i) =>
          hashState(recording.push([{ down: i % 8 ? [] : ['turn'], sticks: {} }])),
        )
        const play = recording.finish()
        for (const mode of ['off', 'on', 'reset']) {
          let state = newState(game, start)
          for (const [count, inputs] of play.runs)
            for (let i = 0; i < count; i++) {
              state = step(game, state, inputs)
              if (mode === 'reset' && state.tick % 60 === 0) motion.reset()
              if (mode !== 'off') {
                const pose = rows[state.game.actor.pose]!
                const values = motion.step(pose, state.tick, 4)
                const before = values.slice()
                assert.ok(values.some(Boolean) && values.every(Number.isFinite))
                assert.deepEqual(motion.step(pose, state.tick, 0), before)
              }
              assert.deepEqual(Object.keys(state.game), ['actor'])
              assert.deepEqual(Object.keys(state.game.actor), ['pose'])
              assert.equal(typeof state.game.actor.pose, 'number')
              assert.equal(hashState(state), hashes[state.tick - 1])
            }
        }
      })
    } finally {
      release(own)
    }
  },
)
test('RST-88 unbound bakes keep both base files byte for byte', { timeout: 60000 }, () => {
  for (const name of ['automata-boy', 'automata-girl']) {
    const path = '../../base-3d/models/' + name
    assert.ok(read(path + '.splat.glb').equals(checked(bakeModel3D(name, read(path + '.glb'), options))))
  }
})
test('RST-43 and RST-88 bound splats follow their source triangle through ten poses', { timeout: 60000 }, () => {
  const { source, bytes, motion, rows } = outfit()
  const old = read('../../base-3d/models/automata-girl.splat.glb')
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

test('RST-43 default humanoid capsules push cloth away only when both joints are present', () => {
  const { source } = outfit()
  const { joints } = checked(readRig3D(source, 'keeper', boneNames3D('humanoid')))
  for (const name of ['hips', 'upperArmLeft', 'lowerArmRight', 'upperLegLeft']) {
    const joint = joints.find((item) => item.name === name)!
    assert.ok(joint, name)
    const bind = joint.bind.slice()
    bind[12] = bind[13] = bind[14] = 0
    const end = bind.slice()
    end[13] = 1
    const rig = {
      joints: [
        { ...joint, name: 'root', parent: -1, bind },
        { ...joint, parent: 0, bind: end },
      ],
    }
    const particle = {
      mesh: 'garment' as const,
      pinned: false,
      neighbors: [],
      position: [name === 'hips' ? 0.08 : 0.03, 0.5, 0],
      joints: [0, 0, 0, 0],
      weights: [1, 0, 0, 0],
    }
    const simulate = (order: number[]) =>
      cloth3D({ particles: [particle], rig, order }).step(
        new Float32Array(order.flatMap(() => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])),
        0,
      )
    assert.ok(simulate([0, 1])[0]! > 0.004, name)
    if (name === 'hips') {
      assert.equal(joint.parent, -1)
      const root = { joints: [{ ...joint, bind }] }
      const near = { ...particle, position: [0.08, 0, 0] }
      const sphere = cloth3D({ particles: [near], rig: root, order: [0] })
      assert.ok(sphere.step(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), 0)[0]! > 0.004)
    }
    for (const order of [[0], [1]]) {
      const offsets = simulate(order)
      assert.equal(offsets[0], 0)
      assert.ok(offsets.every(Number.isFinite))
    }
  }
})

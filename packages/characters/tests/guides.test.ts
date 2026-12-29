import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boneRows } from '@automataframework/3d'
import { rig, pose } from '../../3d/tests/features/figure-live/parts.ts'
import { bindCloth } from '../src/cloth/cloth-bind.ts'
import { outfitMotion } from '../../cloth/tests/outfit.ts'

const limits = [0.004, 0.018, 0.036, 0.055]
const rows = 13
function bind(count = 24, hat: boolean | 'interleaved' = false, closed = false) {
  const ids = [0xffff],
    arc = [0],
    positions = [0, 0, 0]
  for (let id = 0; id < count; id++) {
    const turn = hat === 'interleaved' ? id - (id % 2) : id
    const angle = closed ? (turn * 2 * Math.PI) / count : turn * (hat === 'interleaved' ? 0.06 : 0.12) - 1.4
    for (let row = 0; row < rows; row++) {
      const distance = ((id === 1 ? 0.05 : 0.3) * row) / (rows - 1)
      positions.push(
        Math.sin(angle) * 0.1,
        ((hat === 'interleaved' ? id % 2 === 0 : hat && id < 7) ? 0.1 : 0) - distance,
        Math.cos(angle) * 0.1,
      )
      arc.push(distance)
      ids.push(id)
    }
  }
  const hair = {
    positions: Float32Array.from(positions),
    pins: [],
    rigid: [0],
    strandIds: Uint16Array.from(ids),
    strandArc: Float32Array.from(arc),
    weights: ids.flatMap(() => [1, 0, 0, 0]),
    joints: ids.flatMap(() => [0, 0, 0, 0]),
    ...(hat && { supports: { hat: { brimY: 0.05 } } }),
  }
  return bindCloth(
    { positions: new Float32Array(), pins: [], joints: [], weights: [], free: [], groups: [], rig, panels: [] },
    hair,
  )
}

test('open guides preserve strand order, linear displacement and the short bang limit', () => {
  const result = bind()
  assert.deepEqual(result, bind())
  const {
    particles,
    hair: { _CLOTH_WEIGHTS: weights, _CLOTH_PARTICLES: indices },
  } = result
  assert.equal(particles.length, 33)
  assert.deepEqual(Array.from(indices.slice(0, 4)), [0, 0, 0, 0])
  assert.deepEqual(Array.from(weights.slice(0, 4)), [1, 0, 0, 0])
  for (let id = 0; id < 24; id++) {
    let last = 0
    for (let row = 0; row < rows; row++) {
      const at = (1 + id * rows + row) * 4
      let sum = 0,
        limit = 0,
        shift = 0
      for (let i = at; i < at + 4; i++) {
        const index = indices[i]!,
          w = weights[i]!
        assert.ok(index >= 1 && index < particles.length)
        if (id === 0) assert.ok(index <= 4)
        if (id === 23) assert.ok(index >= 29)
        const node = particles[index]!
        assert.ok(node.kind === 'spring' && !node.pinned)
        if (node.depth === 0) {
          assert.equal(node.parent, -1)
          assert.ok(Math.abs(Math.hypot(...node.normal!) - 1) < 1e-6)
        } else assert.equal(node.parent, index - 1)
        sum += w
        limit += w * limits[(index - 1) % 4]!
        shift += w * node.depth! * 0.03
      }
      assert.ok(Math.abs(1 - sum) < 1e-6)
      assert.ok(limit >= last - 1e-8)
      last = limit
      const expected = ((id === 1 ? 0.005 : 0.03) * row) / (rows - 1)
      assert.ok(Math.abs(shift - expected) < 1e-5)
    }
    if (id === 1) assert.ok(last <= 0.012)
  }
})
test('hat boundaries separate guides and only restrain the first two nodes', () => {
  const { particles, hair } = bind(24, true)
  for (let start = 1; start < particles.length; start += 4) {
    const root = particles[start]!
    assert.ok(root.kind === 'spring')
    assert.ok(Math.abs(root.position[1]) < 1e-6 || Math.abs(root.position[1] - 0.1) < 1e-6)
    for (let level = 0; level < 4; level++) {
      const node = particles[start + level]!
      assert.ok(node.kind === 'spring')
      assert.equal(node.cap, root.position[1] > 0.05 && level < 2 ? 0 : undefined)
    }
  }
  for (let id = 0; id < 24; id++) {
    const at = (1 + id * rows) * 4
    for (const index of [at, at + 2]) {
      const node = particles[hair['_CLOTH_PARTICLES'][index]!]!
      assert.ok(node.kind === 'spring')
      assert.equal(node.cap, id < 7 ? 0 : undefined)
    }
  }
})
test('closed guides wrap, small sets keep every strand and dense sets stop at twelve', () => {
  assert.equal(bind(3).particles.length, 13)
  assert.equal(bind(48, false, true).particles.length, 49)
  const binding = bind(24, false, true).hair
  const wrapped = Array.from({ length: 24 }, (_, id) => {
    const at = (1 + id * rows) * 4
    return binding['_CLOTH_PARTICLES'][at] === 29 && binding['_CLOTH_PARTICLES'][at + 2] === 1
  })
  assert.equal(wrapped.filter(Boolean).length, 3)
})
test('graded motion stays finite and bounded for 120 ticks on fresh guides', () => {
  const { particles } = bind()
  const motion = outfitMotion({ particles, rig, order: [0] })
  const bones = boneRows([0], pose.matrices)
  for (let tick = 0; tick < 120; tick++) {
    bones[3] = 0.03 * Math.sin(tick / 4)
    const offsets = motion.step(bones, tick, 3)
    assert.ok(offsets.every(Number.isFinite))
    for (const [index, node] of particles.entries()) {
      assert.ok(node.kind === 'spring')
      const limit = node.pinned ? 0 : limits[Math.round(node.depth! * 3)]!
      const start = index * 4
      assert.ok(Math.hypot(...offsets.subarray(start, start + 3)) <= limit + 1e-6)
    }
    if (tick > 1) assert.ok(offsets.some(Boolean))
  }
})

for (const closed of [true, false])
  test('interleaved hat roots keep separate ' + (closed ? 'closed' : 'open') + ' guide rings', () => {
    const { particles, hair } = bind(48, 'interleaved', closed)
    assert.equal(particles.length, 49)
    const guides = [new Set<number>(), new Set<number>()]
    for (let id = 0; id < 48; id++) {
      const at = (1 + id * rows) * 4
      const covered = id % 2 === 0
      const first = hair['_CLOTH_PARTICLES'][at]!
      const second = hair['_CLOTH_PARTICLES'][at + 2]!
      if (id < 2 || id >= 46) assert.equal(first === second, !closed)
      for (const start of [first, second]) {
        guides[id % 2]!.add(start)
        const root = particles[start]!
        assert.ok(root.kind === 'spring' && Math.abs(root.position[1] - (covered ? 0.1 : 0)) < 1e-6)
        for (let level = 0; level < 4; level++) {
          const node = particles[start + level]!
          assert.ok(node.kind === 'spring')
          assert.equal(node.cap, covered && level < 2 ? 0 : undefined)
        }
      }
      if (first !== second) {
        const share = hair['_CLOTH_WEIGHTS'][at]!
        assert.ok(share > 0 && share < 1)
      }
    }
    assert.deepEqual(
      guides.map((set) => set.size),
      [6, 6],
    )
  })

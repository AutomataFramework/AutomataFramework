import { test, expect } from 'bun:test'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { Object3D } from 'three/webgpu'
import type { ClothCollider } from '@automataframework/3d'
import { springbone } from '../src/chains/springbone.ts'
import { provider } from '../src/provider.ts'
import type { Wind } from '../src/components/wind.ts'
import { figure, flag, bones } from './panels.ts'

function moving(wind: Wind, pooled = false) {
  const motion = pooled ? springbone(wind, () => {}) : provider(undefined, wind, () => {})
  const copy = figure(flag)
  const springs = copy.springs.slice(0, 2)
  Object.assign(springs[0]!, { pinned: true })
  Object.assign(springs[1]!, { parent: 0, position: [0, -0.2, 0] })
  const strand = { ...copy, springs }
  const offsets = new Float32Array(6)
  const step = (tick: number) => motion.step(strand, bones, tick, offsets)
  step(0)
  return { motion, offsets, step }
}

const sample = (wind: Wind) => {
  const { step, offsets } = moving(wind)
  step(5)
  return offsets
}

test('scalar wind matches positive X velocity and crosswind moves the tip along Z', () => {
  expect(sample(() => 8)).toEqual(sample(() => ({ x: 8, y: 0, z: 0 })))
  expect(sample(() => 8)[3]!).toBeGreaterThan(0)
  expect(sample(() => ({ x: 0, y: 0, z: -8 }))[5]!).toBeLessThan(0)
})

test('600 moving contact steps construct only three collider objects', () => {
  const { motion, step, offsets } = moving(() => 0, true)
  const objects: ClothCollider[] = [
    { shape: 'ball', radius: 0.02 },
    { shape: 'capsule', radius: 0.01, tail3D: { x: 2, y: 1, z: 0 } },
    { shape: 'plane', normal3D: { x: 1, y: 0, z: 0 } },
  ]
  motion.prepare(objects, true)
  // Every Three Object3D, including a collider, takes one consecutive id.
  const start = new Object3D().id
  for (let tick = 1; tick <= 600; tick++) {
    objects[2]!.offset3D = { x: tick / 10000, y: 0, z: 0 }
    step(tick)
  }
  expect(new Object3D().id - start - 1).toBe(3)
  expect(offsets[3]!).toBeGreaterThanOrEqual(0.05999)
})

test('plain Node loads cloth without a GPU and listener counts stabilize after release', () => {
  execFileSync('node', [fileURLToPath(import.meta.resolve('./listeners.ts'))], { stdio: 'inherit' })
})

test('the pool replaces only a changed shape and removes absent colliders', () => {
  const { motion, step, offsets } = moving(() => 0, true)
  const objects: ClothCollider[] = [
    { shape: 'ball', radius: 0.01 },
    { shape: 'ball', radius: 0.01 },
  ]
  motion.prepare(objects, true)
  step(1)
  const start = new Object3D().id
  objects[1] = { shape: 'plane', normal3D: { x: 1, y: 0, z: 0 }, offset3D: { x: 0.1, y: 0, z: 0 } }
  step(2)
  expect(offsets[3]!).toBeGreaterThanOrEqual(0.1)
  objects.pop()
  for (let tick = 3; tick <= 90; tick++) step(tick)
  expect(Math.abs(offsets[3]!)).toBeLessThan(0.001)
  expect(new Object3D().id - start - 1).toBe(1)
})

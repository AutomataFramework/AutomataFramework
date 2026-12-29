import { test, expect } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { Object3D } from 'three/webgpu'
import type { ClothCollider } from '@automataframework/3d'
import { provider } from '../src/provider.ts'
import type { Wind } from '../src/components/wind.ts'
import { figure, flag, bones } from './panels.ts'

function moving(wind: Wind) {
  const motion = provider(undefined, wind, () => {})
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

test('scalar wind matches positive X velocity and crosswind moves the tip along Z', () => {
  const sample = (wind: Wind) => {
    const { step, offsets } = moving(wind)
    step(5)
    return offsets
  }
  expect(sample(() => 8)).toEqual(sample(() => ({ x: 8, y: 0, z: 0 })))
  expect(sample(() => 8)[3]!).toBeGreaterThan(0)
  expect(sample(() => ({ x: 0, y: 0, z: -8 }))[5]!).toBeLessThan(0)
})

test('600 moving contact steps construct only three collider objects', () => {
  const { motion, step, offsets } = moving(() => 0)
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
  execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `
 import assert from 'node:assert/strict'
 import {EventDispatcher} from 'three/webgpu'
 const reached=new Set()
 for(const method of ['addEventListener','removeEventListener','dispatchEvent']){
 const original=EventDispatcher.prototype[method]
 EventDispatcher.prototype[method]=function(...args){
 reached.add(this)
 return original.apply(this,args)
 }
 }
 await import('@automataframework/cloth')
 const {provider}=await import('./src/provider.ts')
 const {figure,flag,bones}=await import('./tests/panels.ts')
 const solver=provider(undefined,()=>1,()=>{})
 let baseline
 for(let cycle=0;cycle<5;cycle++){
 const copy=figure(flag)
 copy.springs[0].pinned=true
 copy.springs[1].parent=0
 for(let tick=0;tick<3;tick++)solver.step(copy,bones,tick,new Float32Array(60))
 solver.release(copy)
 assert(reached.size>0)
 const counts=new Map()
 for(const dispatcher of reached){
 const count=Object.values(dispatcher._listeners??{}).reduce((sum,list)=>sum+list.length,0)
 if(count)counts.set(dispatcher,count)
 }
 baseline??=counts
 assert.deepEqual(counts,baseline)
 }
 `,
    ],
    { cwd: new URL('../', import.meta.url) },
  )
})

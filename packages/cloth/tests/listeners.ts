import assert from 'node:assert/strict'
import { EventDispatcher } from 'three/webgpu'

const reached = new Set<EventDispatcher>()
for (const method of ['addEventListener', 'removeEventListener', 'dispatchEvent'] as const) {
  const prototype = EventDispatcher.prototype
  const original = prototype[method]
  Object.defineProperty(prototype, method, {
    value(this: EventDispatcher, ...args: unknown[]) {
      reached.add(this)
      return Reflect.apply(original, this, args)
    },
  })
}
await import('@automataframework/cloth')
const { provider } = await import('../src/provider.ts')
const { figure, flag, bones } = await import('./panels.ts')
const solver = provider(
  undefined,
  () => 1,
  () => {},
)
let baseline: Map<EventDispatcher, number> | undefined
for (let cycle = 0; cycle < 5; cycle++) {
  const copy = figure(flag)
  Object.assign(copy, { chains: [{ joints: [copy.rig.joints[0]!.name], stiffness: 1, damping: 0.3, gravity: 0 }] })
  copy.springs[0]!.pinned = true
  copy.springs[1]!.parent = 0
  for (let tick = 0; tick < 3; tick++) solver.step(copy, bones, tick, new Float32Array(60))
  solver.release(copy)
  assert.ok(reached.size > 0)
  const counts = new Map<EventDispatcher, number>()
  for (const dispatcher of reached) {
    const listeners: Record<string, unknown[]> = Reflect.get(dispatcher, '_listeners') ?? {}
    const count = Object.values(listeners).reduce((sum, list) => sum + list.length, 0)
    counts.set(dispatcher, count)
    if (baseline) assert.equal(count, baseline.get(dispatcher) ?? 0)
  }
  baseline ??= counts
}

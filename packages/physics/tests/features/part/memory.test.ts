import { expect, test } from 'bun:test'
import { release, restoreState, serialize } from '@automataframework/core'
import { loadPhysics3D, physicsStats3D } from '../../../src/index.ts'
import { fallingBox } from '../../lib/physics.ts'

test('500 save and load cycles keep the same WebAssembly allocation after warmup', async () => {
  const instantiate = WebAssembly.instantiate
  const memories: WebAssembly.Memory[] = []
  WebAssembly.instantiate = new Proxy(instantiate, {
    async apply(target, receiver, parameters) {
      const result = await Reflect.apply(target, receiver, parameters)
      const instance = result instanceof WebAssembly.Instance ? result : result.instance
      memories.push(...Object.values(instance.exports).filter((value) => value instanceof WebAssembly.Memory))
      return result
    },
  })
  const engine = await loadPhysics3D().finally(() => {
    WebAssembly.instantiate = instantiate
  })
  expect(memories.length).toBeGreaterThan(0)
  const bytes = () => memories.reduce((total, memory) => total + memory.buffer.byteLength, 0)
  let warm = 0
  for (let round = 1; round <= 500; round++) {
    const box = fallingBox(engine)
    try {
      box.advance(60)
      const saved = serialize(box.state)
      expect(box.run(() => restoreState(saved)).ok).toBe(true)
    } finally {
      release(box.own)
    }
    expect(physicsStats3D(engine).worlds).toBe(0)
    if (round === 50) warm = bytes()
  }
  expect(bytes()).toBe(warm)
}, 30000)

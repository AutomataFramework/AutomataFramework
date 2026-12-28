import { test, expect } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { bakeWear } from './wear.ts'
import { expected } from './figure-input.ts'

for (const wears of [true, false])
  test(
    'covered garment samples replay across Node and Bun with wears ' + wears,
    async () => {
      const result = await bakeWear(wears)
      const file = fileURLToPath(new URL('./wear.ts', import.meta.url))
      expect(JSON.parse(execFileSync('node', [file, String(wears)], { encoding: 'utf8' }))).toEqual(result)
      expect(result.count - result.kept).toBe(5000)
      if (wears) {
        expect(result.kept).toBeGreaterThan(0)
        expect(result.layers).toEqual([0, 4])
        expect(result.lining).toBe(true)
        expect(result.format).toEqual([5121, 'SCALAR'])
        expect(result.leaks).toBeGreaterThan(0)
        expect(result.intact).toBe(true)
      } else {
        expect(result.format).toBeNull()
        expect(result.kept).toBe(0)
        expect(result.mesh).toBe(expected['keeper.glb'])
        expect(result.bake).toBe('1e3234617ee4538075ca2c7687c7494af582368ce1c811ba79a74fb5f0288fd3')
      }
    },
    60000,
  )

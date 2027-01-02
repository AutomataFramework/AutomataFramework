import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { keepBake, typescriptBaker, type LightBaker } from '@automataframework/world-builder'
import { createRustBaker } from '../src/index.ts'
import { production, room } from './room.ts'

export async function measure(rounds: number) {
  const root = mkdtempSync(join(tmpdir(), 'light-speed-'))
  const input = room()
  async function run(baker: LightBaker, threads: number) {
    const out = join(root, baker.name + threads)
    const start = performance.now()
    const bytes = await keepBake(input, production, out, baker)
    const seconds = (performance.now() - start) / 1000
    const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'))
    const raw = readFileSync(join(out, 'light.bin'))
    const digest = createHash('sha256').update(raw).digest('hex')
    assert.equal(report.baker, baker.name)
    assert.equal(report.version, '1')
    assert.equal(report.digest, digest)
    assert.equal(report.bounces, 2)
    assert.ok(report.rays > 0)
    return { seconds, digest, rays: report.rays, bytes, raw }
  }
  try {
    const times: number[][] = [[], [], []]
    const hashes = new Set<string>()
    let native: Buffer | undefined
    let reference
    for (let round = 0; round < rounds; round++) {
      // oxlint-disable-next-line no-await-in-loop -- Timings must never overlap.
      const before = await run(typescriptBaker, 1)
      reference = before
      times[0]!.push(before.seconds)
      for (const threads of [1, 4]) {
        // oxlint-disable-next-line no-await-in-loop -- Each worker count gets the same machine.
        const result = await run(createRustBaker({ threads }), threads)
        times[threads === 1 ? 1 : 2]!.push(result.seconds)
        native ??= result.raw
        assert.ok(result.raw.equals(native), 'Worker count changed intermediate bytes')
        hashes.add(result.digest)
        assert.equal(result.rays, before.rays)
        assert.ok(
          Buffer.from(result.bytes.subarray(32)).equals(before.bytes.subarray(32)),
          'Neutral field or atlas drift',
        )
      }
    }
    assert.equal(hashes.size, 1)
    // One portable reference for every worker count and operating system.
    assert.equal([...hashes][0], 'd938b272469ad37dc69b550e552e3c5331d0b9775a58877fe3ef9450e7a35701')
    const medians = times.map((values) => values.toSorted((a, b) => a - b)[Math.floor(rounds / 2)]!)
    const speedup = medians.map((value) => medians[0]! / value)
    console.log(
      JSON.stringify({
        times,
        medians,
        speedup,
        rays: reference?.rays,
        typescript: reference?.digest,
        rust: [...hashes][0],
      }),
    )
    assert.ok(speedup[2]! >= 5, 'Four workers must be at least five times faster')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

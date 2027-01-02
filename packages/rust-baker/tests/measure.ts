import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { keepBake, typescriptBaker, type LightBaker } from '@automataframework/world-builder'
import { createRustBaker } from '../src/index.ts'
import { alcove, afterSettings, materialBounce } from './alcove.ts'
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
    assert.ok(report.seconds > 0 && report.seconds <= seconds)
    return { trace: Number(report.seconds), seconds, digest, rays: report.rays, bytes, raw }
  }
  try {
    const workers = [1, 4, availableParallelism()]
    const times = [1, ...workers].map((threads, index) => ({
      baker: index ? 'rust' : 'typescript',
      threads,
      trace: [] as number[],
      wall: [] as number[],
    }))
    const hashes = new Set<string>()
    let native: Buffer | undefined
    let reference
    for (let round = 0; round < rounds; round++) {
      // oxlint-disable-next-line no-await-in-loop -- Timings must never overlap.
      const before = await run(typescriptBaker, 1)
      reference = before
      times[0]!.wall.push(before.seconds)
      times[0]!.trace.push(before.trace)
      for (const [slot, threads] of workers.entries()) {
        // oxlint-disable-next-line no-await-in-loop -- Each worker count gets the same machine.
        const result = await run(createRustBaker({ threads }), threads)
        times[slot + 1]!.wall.push(result.seconds)
        times[slot + 1]!.trace.push(result.trace)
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
    assert.equal([...hashes][0], 'fd845b0729da330d7b27f30bc0f0e5983413eab276d9e62b5f7f95711be7f0c3')
    const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(rounds / 2)]!
    const summary = times.map(({ baker, threads, trace, wall }) => ({
      baker,
      threads,
      trace: median(trace),
      traceSpeedup: median(times[0]!.trace) / median(trace),
      wall: median(wall),
      wallSpeedup: median(times[0]!.wall) / median(wall),
    }))
    console.table(summary)
    console.log(
      JSON.stringify({ times, summary, rays: reference?.rays, typescript: reference?.digest, rust: [...hashes][0] }),
    )
    assert.ok(summary[2]!.wallSpeedup >= 6, 'Four workers must be at least six times faster end to end')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

// Exercise the interior BVH, glazed arch, solar disc and filter on every CI host.
export async function checkAlcove() {
  const out = mkdtempSync(join(tmpdir(), 'light-alcove-'))
  try {
    const input = alcove()
    let first: Buffer | undefined
    for (const threads of [1, 4, availableParallelism()]) {
      // oxlint-disable-next-line no-await-in-loop -- Each bake reuses the same output directory.
      await keepBake(input, afterSettings, out, createRustBaker({ threads, ...materialBounce }))
      const bytes = readFileSync(join(out, 'light.bin'))
      first ??= bytes
      assert.ok(bytes.equals(first), 'Alcove bytes changed with the worker count')
      const digest = createHash('sha256').update(bytes).digest('hex')
      assert.equal(digest, 'd156fe4c8986c287d34a9966c950ba3a8abd56942246966f69c8ddbf0412a31d')
      console.log('Alcove', threads, digest)
    }
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
}

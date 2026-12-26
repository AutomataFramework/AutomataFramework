import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { memoryFolder, packZip } from '@automataframework/tools/sync'

test('A-31b one build has identical zip bytes in Node and Bun east and west of Greenwich', async () => {
  const entries = { 'site/index.html': [60, 62], 'site/images/sky.bin': [255, 0, 127], elsewhere: [42] }
  const files = Object.fromEntries(Object.entries(entries).map(([path, values]) => [path, Uint8Array.from(values)]))
  const reference = await packZip(memoryFolder(files), 'site')
  const unpacked = unzipSync(reference)
  expect(Object.keys(unpacked)).toEqual(['images/sky.bin', 'index.html'])
  expect(unpacked['images/sky.bin']).toEqual(new Uint8Array([255, 0, 127]))
  for (const engine of ['node', 'bun'])
    for (const [zone, offset] of [
      ['Asia/Tokyo', -540],
      ['America/Los_Angeles', 480],
    ] as const) {
      const script = `import { memoryFolder, packZip } from '@automataframework/tools/sync'
      if (new Date(2000,0,1).getTimezoneOffset() !== ${offset}) throw Error('TZ was ignored')
      const build = Object.fromEntries(Object.entries(${JSON.stringify(entries)}).reverse().map(([path, data]) => [path, Uint8Array.from(data)]))
      process.stdout.write(await packZip(memoryFolder(build),'site'))`
      const zip = execFileSync(engine, engine === 'node' ? ['--input-type=module', '-e', script] : ['-e', script], {
        cwd: import.meta.dir,
        env: { ...process.env, TZ: zone },
      })
      expect(zip.equals(reference)).toBe(true)
    }
}, 30_000)

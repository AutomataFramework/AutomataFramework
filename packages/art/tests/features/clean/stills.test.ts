import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clean } from '../../../src/features/clean/clean.ts'
import { decodePng } from '../../../src/lib/png.ts'

// Each native-size strip holds the old cleaner's result at 8bc0560a,
// eight clear pixels, then the result under review.
const subjects = {
  barrel: 'physics/public/models/barrel/colour',
  crate: 'physics/public/models/crate/colour',
  tree: 'camera/public/models/tree/colour',
  sign: 'camera/public/textures/waymark/waymark.sign',
}
for (const [name, path] of Object.entries(subjects))
  test('reproduce the ' + name + ' review still', async () => {
    const source = readFileSync(new URL('../../../../examples-3d/' + path + '.png', import.meta.url))
    const strip = decodePng(
      readFileSync(new URL('../../../../../docs/superpowers/audits/a-01c/' + name + '.png', import.meta.url)),
    )
    const { width, height, rgba } = await clean(source)
    assert.equal(strip.width, width * 2 + 8)
    assert.equal(strip.height, height)
    for (let y = 0; y < height; y++) {
      const end = (y + 1) * strip.width * 4
      assert.deepEqual(strip.rgba.subarray(end - width * 4, end), rgba.subarray(y * width * 4, (y + 1) * width * 4))
    }
  })

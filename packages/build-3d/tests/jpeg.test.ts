import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { decodeJpeg, writePng } from '../src/index.ts'
import { greyScan, jpeg, modes, type Unsupported } from './fixture.ts'

const expected = {
  grey: 'e174a5f4ada0418abaec2cc41d2a03faa4c5bb66a06ddfa9787b0738014ba834',
  '4:4:4': '6b87061a63c9785eb7c808b9d75e5e8eebcedf59df8731a1513a4be4c608f58e',
  '4:2:2': '473d21596742211ba502f332de3e70ba921c09b2fad2071ab45fc20dc6ba9950',
  '4:2:0': '79150439bec207986ae0928447c3d3f58447c7f7d628db84d9858987100d67c5',
}

test('RST-3 baseline pixels survive every restart marker and the wrap back to RST0', () => {
  for (const mode of modes)
    for (const interval of [0, 1, 3]) {
      const { pixels } = decodeJpeg(jpeg(mode, interval))
      expect(createHash('sha256').update(pixels).digest('hex'), mode).toBe(expected[mode])
    }
})

test('a missing end or out-of-sequence restart is refused', () => {
  const bytes = jpeg('4:2:0', 1)
  expect(() => decodeJpeg(bytes.subarray(0, -2))).toThrow('damaged')
  const restart = bytes.findIndex((value, index) => value === 208 && bytes[index - 1] === 255)
  expect(restart).toBeGreaterThan(0)
  bytes[restart] = 209
  expect(() => decodeJpeg(bytes)).toThrow('damaged')
})

const unsupported: Unsupported[] = ['progressive', '12-bit', 'arithmetic-coded', 'CMYK', 'YCCK']
test('RST-3 and RST-91 unsupported JPEGs name the problem and fix in one sentence', () => {
  for (const reason of unsupported)
    expect(() => decodeJpeg(jpeg('4:4:4', 0, reason))).toThrow(
      new Error(`This JPEG is ${reason}, so save it as an 8-bit baseline RGB JPEG or a PNG.`),
    )
})

test('RST-91 Node and Bun produce identical pixels and PNG bytes', () => {
  const results = modes.flatMap((mode) => {
    const image = decodeJpeg(jpeg(mode, 1))
    return [image.pixels, writePng(image)]
  })
  // Resolve the workspace entry from source before the first build, as the prepare script does.
  const source = `
    import { registerHooks } from 'node:module'
    import { jpeg, modes } from './fixture.ts'
    registerHooks({resolve(name,context,next) {
      if(name==='@automataframework/art/pixels')return next(new URL('../../art/src/pixels/index.ts',import.meta.url).href,context)
      return next(name === '@automataframework/core' ? new URL('../../core/src/index.ts',import.meta.url).href : name, context)
    }})
    const { decodeJpeg, writePng } = await import('../src/index.ts')
    for (const mode of modes) {
      const image = decodeJpeg(jpeg(mode,1))
      process.stdout.write(image.pixels)
      process.stdout.write(writePng(image))
    }`
  const run = () => execFileSync('node', ['--input-type=module', '-e', source], { cwd: import.meta.dir })
  expect(run()).toEqual(Buffer.concat(results))
  expect(run()).toEqual(Buffer.concat(results))
})

test('a stuffed FF byte is entropy and the next block still decodes', () => {
  // Four DC differences (0, 0, +255, -255), each followed by a two-bit end-of-block code.
  const entropy = Uint8Array.of(0, 8, 0xff, 0, 0x20, 0)
  const { pixels } = decodeJpeg(greyScan(32, 8, entropy))
  expect([0, 8, 16, 24].map((x) => pixels[4 * x])).toEqual([128, 128, 255, 128])
})

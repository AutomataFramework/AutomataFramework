import { plainLook3D } from '../../../src/look/plain.ts'
import { expect, test } from 'bun:test'
import { automataLook3D } from '../../../src/index.ts'
import { cell3D, program3D } from '../../../src/look/look.ts'
import { automata56 } from '../../../src/look/automata-56.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { palette, level, referenceLook, samples } from '../../lib/reference-looks.ts'

test('3D-27 both looks read the supplied targets without changing them', async () => {
  const backend = referenceBackend3D()
  const targets = samples()
  backend.writeTargets(targets)
  async function check(look: typeof plainLook3D) {
    const frame = { near: 1, far: 10, width: targets.width, height: targets.height }
    backend.drawLook(backend.createProgram(program3D(look)), { ...frame, values: look.uniforms?.(frame) })
    expect(await backend.readFrame()).toEqual(referenceLook(targets, look === plainLook3D, 1, 10))
    expect(await backend.readTargets()).toEqual(targets)
  }
  await check(plainLook3D)
  await check(automataLook3D)
})
test('3D-28 five light bands, 56 distinct colours and opaque output', () => {
  expect(new Set(automata56).size).toBe(56)
  expect(automata56).toHaveLength(56)
  for (const hex of automata56) expect(hex).toMatch(/^#[a-f0-9]{6}$/)
  const output = referenceLook(samples(), false, 1, 10)
  for (let lit = 0; lit < 256; lit++) {
    expect(level(lit)).toBe(lit < 52 ? 92 : lit < 103 ? 140 : lit < 154 ? 186 : lit < 205 ? 224 : 255)
    expect(palette).toContainEqual(Array.from(output.slice(lit * 4, lit * 4 + 3)))
    expect(output[lit * 4 + 3]).toBe(255)
  }
})
function ink(labels: number[], depths: number[]) {
  const width = labels.length
  const frame = referenceLook(
    {
      width,
      height: 1,
      owner: new Uint16Array(labels),
      depth: new Float32Array(depths),
      colour: new Uint8Array(width * 4).fill(255),
    },
    false,
    1,
    10,
  )
  return labels.flatMap((_, i) => (frame.slice(4 * i, 4 * i + 3).join() === palette[0]!.join() ? [i] : []))
}
test('3D-28 ink lies on the far side or on the higher owner at a seam', () => {
  expect(ink([1, 1, 1, 1], [0, 0, 0, 0])).toEqual([])
  expect(ink([1, 1, 1, 1], [0, 0, 0.5, 0.5])).toEqual([2])
  expect(ink([2, 2, 1, 1], [0, 0, 0.5, 0.5])).toEqual([2])
  expect(ink([2, 2, 1, 1], [0, 0, 0, 0])).toEqual([1])
  expect(ink([0, 0, 1, 0, 0], [1, 1, 0, 1, 1])).toEqual([1, 3])
})
const cell = (keep: number) => cell3D(keep, automataLook3D.grid!)
test('3D-31 nearest row count wins, larger cell on ties', () => {
  for (const keep of [720, 1080, 1440, 1536, ...Array.from({ length: 3000 }, (_, i) => 1200 + i)]) {
    expect(Number.isInteger(cell(keep))).toBe(true)
    expect(keep / cell(keep)).toBeGreaterThanOrEqual(240)
    expect(keep / cell(keep)).toBeLessThanOrEqual(288)
  }
  expect([1, 352, 640, 900, 1170].map(cell)).toEqual([1, 2, 3, 3, 4])
})

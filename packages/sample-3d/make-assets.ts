import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const words = (...values: number[]) => Buffer.from(new Uint32Array(values).buffer)

function splats(points: number[], radius: number, colour: number[]) {
  const count = points.length / 3
  const attributes: Record<string, number> = {}
  const buffers: Buffer[] = []
  const bufferViews = []
  const accessors = []
  let byteLength = 0
  const prefix = 'KHR_gaussian_splatting'
  for (const [name, values] of Object.entries({
    POSITION: points,
    ROTATION: [0, 0, 0, 1],
    SCALE: [radius, radius, radius],
    OPACITY: [0.94],
    SH_DEGREE_0_COEF_0: colour,
  })) {
    const positions = name === 'POSITION'
    const bytes = Buffer.from(
      new Float32Array(positions ? values : Array.from({ length: count }, () => values).flat()).buffer,
    )
    const bufferView = buffers.length
    attributes[positions ? name : prefix + ':' + name] = bufferView
    buffers.push(bytes)
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes.length })
    byteLength += bytes.length
    accessors.push({
      bufferView,
      count,
      componentType: 5126,
      type: positions ? 'VEC3' : values.length === 1 ? 'SCALAR' : 'VEC' + values.length,
    })
  }
  const primitive = {
    mode: 0,
    attributes,
    extensions: { [prefix]: { kernel: 'ellipse', colorSpace: 'srgb_rec709_display' } },
  }
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: '2.0' },
      extensionsUsed: [prefix],
      extensionsRequired: [prefix],
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [primitive] }],
      buffers: [{ byteLength }],
      bufferViews,
      accessors,
    }),
  )
  const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])

  return Buffer.concat([
    words(0x46546c67, 2, 28 + padded.length + byteLength, padded.length, 0x4e4f534a),
    padded,
    words(byteLength, 0x004e4942),
    ...buffers,
  ])
}

function chime(frequency: number) {
  const rate = 16000
  const samples = rate / 4
  const wave = Buffer.alloc(44 + samples * 2)
  wave.write('RIFF')
  wave.writeUInt32LE(wave.length - 8, 4)
  wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20) // PCM
  wave.writeUInt16LE(1, 22) // Mono
  wave.writeUInt32LE(rate, 24)
  wave.writeUInt32LE(rate * 2, 28)
  wave.writeUInt16LE(2, 32)
  wave.writeUInt16LE(16, 34)
  wave.write('data', 36)
  wave.writeUInt32LE(samples * 2, 40)
  for (let index = 0; index < samples; index++) {
    const phase = (2 * Math.PI * frequency * index) / rate
    wave.writeInt16LE(Math.round(6000 * (1 - index / samples) * Math.sin(phase)), 44 + index * 2)
  }
  return wave
}

export function makeAssets(root = join(import.meta.dirname, 'public')) {
  const folder = join(root, 'models')
  mkdirSync(join(root, 'sounds'), { recursive: true })
  for (const [name, frequency] of Object.entries({
    checkpoint: 660,
    quay: 523,
    hall: 659,
    yard: 784,
    step: 110,
    call: 247,
    gate: 165,
    dawn: 988,
  }))
    writeFileSync(join(root, 'sounds', name + '.wav'), chime(frequency))
  mkdirSync(folder, { recursive: true })
  for (const name of ['oak', 'pine', 'sky']) {
    const points: number[] = []
    const sky = name === 'sky'
    for (let row = 0; row <= 24; row++) {
      const height = row / 24
      const angle = (height * Math.PI) / 2
      const width = sky
        ? 45 * Math.cos(angle)
        : row < 7
          ? 0.08
          : name === 'pine'
            ? 1.8 * (1 - height)
            : 1.35 * Math.sin(((row - 6) * Math.PI) / 18)
      for (let step = 0; step < (sky ? 72 : 22); step++) {
        const turn = (2 * Math.PI * step) / (sky ? 72 : 22) + (sky ? row * 2.4 : 0)
        points.push(width * Math.cos(turn), sky ? 45 * Math.sin(angle) : height * 4, width * Math.sin(turn))
      }
    }
    writeFileSync(
      join(folder, name + '.glb'),
      splats(
        points,
        sky ? 0.065 : 0.14,
        sky ? [1.7, 1.5, 1.2] : name === 'oak' ? [-1, 0.1, -0.15] : [-1.3, -0.25, -0.2],
      ),
    )
  }
}
if (import.meta.main) makeAssets()

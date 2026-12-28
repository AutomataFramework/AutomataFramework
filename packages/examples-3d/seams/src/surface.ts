import type { Renderer } from '@automataframework/core'
import {
  registerFigure,
  drawFigure,
  setFigureOverlay,
  paintFigureOverlay,
  wearGarment,
  type FigurePart,
  type FigureCloud,
} from '@automataframework/3d'
import type { Rig } from '@automataframework/3d/scene'

const size = 64
const rgba = (width: number, height: number, colour: readonly number[]) =>
  Uint8Array.from({ length: width * height * 4 }, (_, i) => colour[i % 4]!)
const palette = [
  [255, 34, 12, 204],
  [255, 187, 22, 112],
  [19, 227, 190, 116],
  [35, 35, 223, 164],
] as const
const paper = [
  [240, 15, 18, 255],
  [12, 244, 65, 255],
  [43, 51, 209, 255],
] as const
const names = [0, 1, 2, 3] as const

function panel(layer: number, cloud: boolean): FigurePart {
  const uv: number[] = []
  if (cloud) {
    for (let y = 0; y < size / 2; y++) for (let x = 0; x < size; x++) uv.push((x + 0.5) / size, (y + 0.5) / (size / 2))
  } else uv.push(0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1)
  const count = uv.length / 2
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) positions.set([(uv[i * 2]! - 0.5) * 2, 0.5 - uv[i * 2 + 1]!, layer * 0.045], i * 3)
  const shared = {
    positions,
    layer,
    regions: new Uint8Array(count).fill(16 + layer),
    joints: new Uint16Array(count * 4),
    weights: Float32Array.from({ length: count * 4 }, (_, i) => Number(i % 4 === 0)),
    colors: rgba(count, 1, paper[layer]!),
  }
  if (!cloud)
    return {
      ...shared,
      kind: 'mesh',
      uvs: new Float32Array(uv),
      normals: Float32Array.from(positions, (_, i) => Number(i % 3 === 2)),
      texture: { width: size, height: size, bytes: new Uint8Array(size * size * 4).fill(255) },
    }
  return {
    ...shared,
    kind: 'cloud',
    // The green lining occupies a different island from the blue coat.
    atlasUV: Float32Array.from(uv, (value) => (layer === 1 ? 0.75 + value / 4 : value)),
    covered: new Uint8Array(count).fill(layer === 2 ? 0 : layer + 1),
    rotations: Float32Array.from(shared.weights, (_, i) => Number(i % 4 === 3)),
    scales: Float32Array.from(positions, (_, i) => (i % 3 === 2 ? 0.002 : 0.034)),
    opacity: new Float32Array(count).fill(1),
  }
}
const tear = {
  threshold: 0.5,
  picture: {
    width: size,
    height: size,
    bytes: Uint8Array.from({ length: size * size }, (_, i) => {
      const x = (i % size) - 21,
        y = Math.floor(i / size) - 32
      return 4 * x * x + y * y < 320 ? 255 : 0
    }),
  },
}
export function paperSurface(rig: Rig, cloud: boolean, loaded: string | null, dust?: readonly FigureCloud[]) {
  const figure = loaded ?? 'paper'
  let previous = ''
  let painted = false
  let open = false
  return (renderer: Renderer, matrices: number[], state: { wings: string; marks: string; tint: string }) => {
    if (!previous && !loaded)
      registerFigure(renderer, figure, dust ? [...dust] : [panel(0, cloud), panel(1, cloud), panel(2, cloud)], rig)
    const key = state.wings + state.tint
    const patch = state.marks === 'spots'
    if (key !== previous) {
      for (const slot of names) {
        const colour = palette[state.wings === 'sun' ? slot : 3 - slot]!
        const width = size >> Math.min(slot, 2)
        setFigureOverlay(
          renderer,
          figure,
          slot,
          state.tint === 'off'
            ? null
            : {
                id: 'ink-' + slot,
                picture: { width, height: width, bytes: rgba(width, width, colour) },
                regions: dust
                  ? { 1: { tint: '#00ff00' }, 2: { strength: 0 } }
                  : { 16: { strength: 0 }, 17: { strength: 0 }, 18: { roughness: 0.25 + slot * 0.12 } },
              },
        )
      }
      painted = false
      previous = key
    }
    if (!dust && state.tint === 'on' && patch !== painted) {
      const at = { x: 10, y: 5, width: 4, height: 6 }
      const colour = patch ? [255, 240, 12, 255] : palette[state.wings === 'sun' ? 3 : 0]!
      paintFigureOverlay(renderer, figure, 3, at, rgba(at.width, at.height, colour))
      painted = patch
    }
    const torn = state.marks === 'plain'
    if (torn !== open) {
      wearGarment(renderer, figure, 2, torn ? tear : null)
      open = torn
    }
    drawFigure(renderer, figure, { matrices }, { owner: 7 })
  }
}

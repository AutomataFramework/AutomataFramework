import {
  contentValue,
  emitter,
  feelParticles,
  presentationFlag,
  presentationFlagOn,
  sharedAtom,
  type Renderer,
  type Simulation,
  type Vector3D,
} from '@automataframework/core'
import { paintFigureOverlay, setFigureOverlay, type SurfaceOverlay } from '@automataframework/3d'
import { detachPart3D } from '@automataframework/worlds'
import { figure } from './figure.ts'

export const marks = sharedAtom('sample:marks', [] as Vector3D[])
export const sparks = presentationFlag({ id: 'sample:sparks', label: 'Sparks', default: true })
export const hit = { x: 0.61, y: 0.13, z: 0.18 }
const file = contentValue(emitter, {
  format: 1,
  kind: 'emitter',
  id: 'sample-burst',
  uid: 'uid://a71dl5q3iqo3f',
  count: 6,
  gpu: { count: 12 },
  life: 0.4,
  size: 0.05,
  seed: 23,
  speed: { least: 0.5, most: 1 },
  spread: 60,
  direction: [1, 1, 0],
  gravity: -1,
  colours: ['#ffff00'],
  material: 'sample-coat',
  fade: 'shrink',
  lessMotion: 'none',
})

export function strike(simulation: Simulation, position3D: Vector3D) {
  const store = simulation.shared(marks)
  store.set([...store.get(), position3D])
  detachPart3D(simulation, figure.id, 'sample-arm')
}

export function burst(renderer: Renderer, position3D: Vector3D) {
  if (!presentationFlagOn(renderer, sparks.id)) return
  feelParticles(renderer).push({
    file,
    startTick: 0,
    time: { startTick: 0, tick: 3, tickProgress: 0 },
    impact: { position3D },
  })
}

export function paint(renderer: Renderer, point: Vector3D) {
  const size = 32
  const overlay: SurfaceOverlay = {
    id: 'sample-ink',
    picture: { width: size, height: size, bytes: new Uint8Array(size * size * 4) },
  }
  setFigureOverlay(renderer, figure.id, 0, overlay)
  const x = Math.floor(((point.x + 1) * size) / 2) - 3
  const y = Math.floor(((point.y + 1) * size) / 2) - 3
  const ink = Uint8Array.from({ length: 6 * 6 * 4 }, (_, index) => (index % 4 === 0 || index % 4 === 3 ? 255 : 0))
  paintFigureOverlay(renderer, figure.id, 0, { x, y, width: 6, height: 6 }, ink)
}

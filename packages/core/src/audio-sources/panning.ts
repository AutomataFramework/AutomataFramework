import { cross, dot, normalize3D, subtract3D, type Vector3D } from '../numbers/vector-3d.ts'
import type { Listener3D } from '../requests/sound-position-3d.ts'

export type Pan = number | Vector3D
export type Panner = StereoPannerNode | PannerNode

// Transform into Web Audio's default listener space without moving a shared context's listener.
export function direction3D(position3D: Vector3D, listener: Listener3D): Vector3D {
  const offset = subtract3D(position3D, listener.position3D)
  const forward = normalize3D(listener.forward3D)
  const right = normalize3D(cross(forward, listener.up3D))
  return { x: dot(offset, right), y: dot(offset, cross(right, forward)), z: -dot(offset, forward) }
}

export function movePanner(panner: Panner, pan: Pan, time: number) {
  if ('pan' in panner) {
    if (typeof pan === 'number') panner.pan.setTargetAtTime(pan, time, 0.05)
  } else if (typeof pan !== 'number') {
    panner.positionX.setValueAtTime(pan.x, time)
    panner.positionY.setValueAtTime(pan.y, time)
    panner.positionZ.setValueAtTime(pan.z, time)
  }
}

function createPanner(context: BaseAudioContext, pan?: Pan) {
  if (pan === undefined) return
  if (typeof pan === 'number') {
    const node = context.createStereoPanner?.()
    if (node) node.pan.value = pan
    return node
  }
  const node = context.createPanner()
  node.panningModel = 'HRTF'
  node.rolloffFactor = 0
  movePanner(node, pan, context.currentTime)
  return node
}

export function connectPanner(context: BaseAudioContext, input: AudioNode, output: AudioNode, pan?: Pan) {
  const panner = createPanner(context, pan)
  if (panner) input.connect(panner).connect(output)
  else input.connect(output)
  return panner
}

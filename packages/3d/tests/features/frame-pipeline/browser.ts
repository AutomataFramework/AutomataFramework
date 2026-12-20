import { createContext, provide, newState, hashState } from '@automataframework/core'
import { openStage3D, openBackend3D, type FrameTargets3D } from '../../../src/index.ts'
import { settings } from '../figures/game.ts'
import { referenceLook } from '../../lib/reference-looks.ts'
import { game, owners } from './scene.ts'

async function allocation() {
  const canvas = document.createElement('canvas')
  const backend = await openBackend3D(canvas)
  const native = backend.native()
  const counts = [backend.gpuBytes()]
  const size = 512
  function account(bytes: number) {
    backend.account(bytes)
    counts.push(backend.gpuBytes())
  }
  if (native.kind === 'webgpu') {
    if (native.context !== canvas.getContext('webgpu')) throw new Error('Unexpected device context')
    const buffer = native.device.createBuffer({ size, usage: GPUBufferUsage.VERTEX })
    account(buffer.size)
    buffer.destroy()
  } else {
    const { gl } = native
    if (gl !== canvas.getContext('webgl2')) throw new Error('Unexpected graphics context')
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, size, gl.STATIC_DRAW)
    account(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE))
    gl.deleteBuffer(buffer)
  }
  account(-size)
  backend.release()
  return { kind: native.kind, counts }
}

async function exercise() {
  let extensions = 0
  WebGL2RenderingContext.prototype.getExtension = () => {
    extensions++
    throw new Error('Unexpected extension')
  }
  const native = await allocation()
  const own = createContext()
  const order: string[] = []
  let active: FrameTargets3D
  const open = openStage3D({
    hooks: {
      postSolid(targets) {
        active = targets
        order.push('solid')
      },
      beforePresent(targets) {
        if (targets !== active) throw new Error('Changed targets')
        order.push('present')
      },
    },
  })
  const stage = await provide(own, () =>
    open({
      parent: document.body,
      manifest: settings,
      pixelArt: false,
      read: async (path) => (await fetch(path)).blob(),
    }),
  )
  const state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  const hash = hashState(state)
  const copy = document.createElement('canvas')
  copy.width = 320
  copy.height = 180
  const context = copy.getContext('2d')!
  async function draw(plain: boolean) {
    stage.draw(game, state)
    context.drawImage(stage.canvas, 0, 0)
    const pixels = context.getImageData(0, 0, 320, 180).data
    const targets = await stage.readTargets3D()
    const expected = referenceLook(targets, plain, 0.5, 12)
    return {
      matching: pixels.every((value, index) => value === expected[index]),
      owners: owners(targets.owner),
      format: [active.colour, active.depth, active.owner],
      hash: hashState(state),
      point: stage.project3D({ x: 0.5, y: 1, z: 0 }),
      pixel: Array.from(pixels.slice(0, 4)),
    }
  }
  const initial = await draw(false)
  stage.look('plain')
  const pending = stage.canvas.style.imageRendering
  const plain = await draw(true)
  stage.look('automata')
  const restored = await draw(false)
  stage.release()
  return { native, extensions, initial, plain, restored, pending, order, hash, backend: stage.rendererName() }
}
Object.assign(window, { exercise })
export type Exercise = typeof exercise
declare const GPUBufferUsage: Record<'VERTEX', number>

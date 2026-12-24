import { withOwner, type Api } from '../../packages/core/tests/lib/shader-fixture.ts'
import { referenceBackend3D } from '../../packages/3d/tests/lib/reference-backend.ts'
import { figurePass } from '../../packages/3d/tests/lib/figure-pass.ts'
import { shaderPipeline3D } from '../../packages/3d/src/stage/pipeline.ts'
import { plainLook3D } from '../../packages/3d/src/look/plain.ts'
import { vintageCorePipeline3D } from '../../packages/3d/src/vintage/look/pipeline.ts'
import { modernPipeline3D as modernLook3D } from '../../packages/3d/src/modern/look/look.ts'
import { boneRows3D } from '../../packages/3d/src/index.ts'
import { openBackend3D, splatSurface3D } from '../../packages/3d/src/gpu.ts'
import { compose3D, readGlb3D, readRig3D, readSkin3D, remapJoints3D } from '../../packages/3d/src/scene.ts'

import type { Result } from '../../packages/core/src/index.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}
const width = 720,
  height = 360
const origin = { x: 0, y: 0, z: 0 }
const identity = compose3D(origin)
const shot = { position3D: { ...origin, z: 2 }, target3D: origin }
const hooks = { postSolid() {}, beforePresent() {} }

function centre(index: number) {
  return { x: (index % 72) * 10 + 5, y: Math.floor(index / 72) * 10 + 5 }
}

function probes(surface: ReturnType<typeof splatSurface3D>, total: number, bytes: string) {
  const file = 'figure.glb'
  const model = checked(readGlb3D(file, Uint8Array.fromBase64(bytes)))
  const skin = model.source.skins[0]!
  if (total === 128) {
    delete skin.inverseBindMatrices
    while (skin.joints.length < total)
      skin.joints.push(model.source.nodes.push({ name: 'extra' + skin.joints.length, children: [] }) - 1)
  }
  const rig = checked(readRig3D(model, file))
  const order = checked(remapJoints3D(rig, model, file))
  if (rig.joints.length !== total || order.some((joint, index) => joint !== index)) throw Error('Changed joint order')
  const offsets = order.map((index) => ({ x: ((index % 16) + 1) / 32, y: (Math.floor(index / 16) + 1) / 16, z: 0 }))
  const matrices = offsets.flatMap((offset) => [...compose3D(offset)])
  // Separate coincident corners into pixel cells, preserving all RST-4 influences.
  // Probe every joint too, including those with no original weight.
  const { joints, weights } =
    total === 87 ? checked(readSkin3D(model, file)).primitives[0]! : { joints: [], weights: [] }
  for (const index of order) {
    joints.push(index, 0, 0, 0)
    weights.push(1, 0, 0, 0)
  }
  const count = joints.length / 4
  const positions: number[] = []
  for (let index = 0; index < count; index++) {
    const pixel = centre(index)
    let x = ((pixel.x + 0.5) * 2) / width - 1,
      y = 1 - ((pixel.y + 0.5) * 2) / height
    for (let slot = index * 4; slot < index * 4 + 4; slot++) {
      const offset = offsets[joints[slot]!]!
      x -= weights[slot]! * offset.x
      y -= weights[slot]! * offset.y
    }
    positions.push(x, y, 0.5)
  }
  const geometry = surface.prepareSkin(
    {
      positions,
      count,
      matrix: identity,
      rotations: Array(count * 4).fill(0),
      colours: Array(count * 3).fill(1),
      opacity: Array(count).fill(1),
      scales: Array.from({ length: count }, () => [2 / width, 2 / height, 0.001]).flat(),
    },
    { joints, weights },
  )
  const batch = { geometry, uniforms: new Float32Array(40), joints: boneRows3D(order, matrices) }
  surface.draw(
    batch,
    { owner: total, position3D: origin },
    identity,
    { ambient: 1, sunDirection3D: shot.position3D },
    1,
  )
  const solid = { draws: [batch, { ...batch }], program: surface.program, background: [0, 0, 0, 1] }
  return { solid, count }
}
function measure(owner: Uint16Array, { look, count, total }: { look: string; count: number; total: number }) {
  let worst = 0
  for (let index = 0; index < count; index++) {
    const { x, y } = centre(index)
    let horizontal = 0,
      vertical = 0,
      pixels = 0
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        if (owner[(y + dy) * width + x + dx] !== total) continue
        horizontal += dx
        vertical += dy
        pixels++
      }
    if (!pixels) throw Error(`${look} lost vertex ${index} of ${count} with ${total} joints`)
    worst = Math.max(worst, Math.hypot(horizontal, vertical) / pixels)
  }
  return { count, worst }
}

function shared(api: Api, bytes: string) {
  return withOwner(api, async (owner) => {
    const surface = splatSurface3D(referenceBackend3D())
    const draw = figurePass(owner, width, height)
    async function test(total: number) {
      const { solid, count } = probes(surface, total, bytes)
      const picture = await draw(solid)
      return measure(picture.owner, { look: 'shared', count, total })
    }
    return { backend: owner.gpu.api, full: await test(128), original: await test(87) }
  })
}

async function exercise(look: string, bytes: string) {
  WebGL2RenderingContext.prototype.getExtension = () => {
    throw Error('Unexpected extension')
  }
  const backend = await openBackend3D(document.createElement('canvas'))
  const native = backend.native()
  let uploads = 0
  function countRows<Write extends (...values: never[]) => void>(write: Write) {
    return new Proxy(write, {
      apply(target, receiver, args) {
        if (args[2] instanceof Float32Array && (args[2].length === 128 * 12 || args[2].length === 87 * 12)) uploads++
        return Reflect.apply(target, receiver, args)
      },
    })
  }
  if (native.kind === 'webgpu') {
    native.device.pushErrorScope('validation')
    const { queue } = native.device
    queue.writeBuffer = countRows(queue.writeBuffer)
  } else native.gl.bufferSubData = countRows(native.gl.bufferSubData)
  const pipeline =
    look === 'modern'
      ? modernLook3D({ film: { jitter: false } })
      : look === 'vintage'
        ? vintageCorePipeline3D()
        : shaderPipeline3D(plainLook3D)
  pipeline.open(backend, null, 2)
  pipeline.resize(width, height)
  const surface = splatSurface3D(backend)
  async function draw(total: number) {
    const { solid, count } = probes(surface, total, bytes)
    pipeline.draw({ solid, faded: [], projection: identity }, shot, hooks)
    const { owner } = await pipeline.targets().read()
    return measure(owner, { look, count, total })
  }
  let full, original
  try {
    full = await draw(128)
    original = await draw(87)
    const error = native.kind === 'webgpu' ? (await native.device.popErrorScope())?.message : native.gl.getError()
    if (error) throw Error(String(error))
  } finally {
    pipeline.close()
    backend.release()
  }
  return { backend: backend.name, full, original, uploads, remaining: backend.gpuBytes() }
}
Object.assign(window, { exerciseBoneRows: exercise, sharedBoneRows: shared })
export type Exercise = typeof exercise
export type Shared = typeof shared

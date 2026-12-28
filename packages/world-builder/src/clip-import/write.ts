import { bakeDigest, packGlb } from '@automataframework/3d/bake'
import type { ClipFile } from '@automataframework/3d/scene'
import { float32 } from '../codecs/gltf.ts'
import type { ClipImport, FittedClip } from './fit.ts'

type Inputs = { source: Uint8Array; template: string; model: Uint8Array }

function attribution({ credit, frames, template, source, model }: ClipImport & Inputs) {
  const { dataset, licence, licenceUrl, url, changes, line } = credit
  if (!['CC0-1.0', 'CC-BY-4.0', 'MIT'].includes(licence)) throw Error('Use a CC0-1.0, CC-BY-4.0 or MIT licence.')
  if (licence === 'CC-BY-4.0' && (!line?.trim() || !licenceUrl?.trim() || !changes?.trim()))
    throw Error('CC-BY-4.0 needs a credit line, licenceUrl and changes.')
  const automataClip = {
    format: 1,
    dataset,
    licence,
    licenceUrl,
    url,
    changes,
    sourceDigest: bakeDigest(source),
    frames,
    template,
    templateDigest: bakeDigest(model),
  }
  return { version: '2.0', copyright: line, extras: { automataClip } }
}

/** Keep the original inputs until packing so the credit identifies the exact bytes, including line endings. */
export function writeClip(
  { rig, frameSeconds, tracks }: FittedClip,
  options: ClipImport & Inputs,
): { readonly glb: Uint8Array; readonly clip: ClipFile } {
  const asset = attribution(options)
  const { id, loop, frames } = options
  const count = frames[1] - frames[0] + 1
  const times = Float32Array.from({ length: count }, (_, index) => index * frameSeconds)
  if (times.some((time, i) => !Number.isFinite(time) || (i > 0 && time <= times[i - 1]!)))
    throw Error('Invalid frame duration.')
  const binary = new Uint8Array(tracks.reduce((total, track) => total + track.values.byteLength, times.byteLength))
  const view = new DataView(binary.buffer)
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number }[] = []
  let byteOffset = 0
  const streams = [times, ...tracks.map((track) => track.values)]
  const accessors = streams.map((values, bufferView) => {
    bufferViews.push({ buffer: 0, byteOffset, byteLength: values.byteLength })
    for (const value of values) {
      view.setFloat32(byteOffset, value, true)
      byteOffset += 4
    }
    const type = bufferView === 0 ? 'SCALAR' : values.length === count * 4 ? 'VEC4' : 'VEC3'
    return {
      bufferView,
      componentType: float32,
      count,
      type,
      min: bufferView ? undefined : [0],
      max: bufferView ? undefined : [times[count - 1]],
    }
  })
  const nodes = rig.joints.map(({ name, position3D: p, rotation3D: r, scale3D: s }, index) => {
    const children = rig.joints.flatMap(({ parent }, child) => (parent === index ? [child] : []))
    return {
      name,
      translation: [p.x, p.y, p.z],
      rotation: [r.x, r.y, r.z, r.w],
      scale: [s.x, s.y, s.z],
      ...(children.length && { children }),
    }
  })
  const channels = tracks.map(({ node, path }, sampler) => ({ sampler, target: { node, path } }))
  const samplers = tracks.map((_, index) => ({ input: 0, output: index + 1 }))
  const animations = [{ name: id, channels, samplers }]
  const glb = packGlb(
    { asset, nodes, animations, buffers: [{ byteLength: binary.byteLength }], bufferViews, accessors },
    binary,
  )
  const clip: ClipFile = {
    format: 1,
    id,
    kind: 'clip3D',
    source: { model: id + '-motion', clip: id },
    framesPerSecond: 1 / frameSeconds,
    loop,
    markers: [],
  }
  return { glb, clip }
}

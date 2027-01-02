import { clamp, distance3D } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import {
  Fn,
  Loop,
  bool,
  float,
  ivec2,
  mix,
  screenCoordinate,
  smoothstep,
  textureLoad,
  uniform,
  vec2,
  vec4,
} from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { PassSettings } from '../../appearance/types.ts'
import { bypassInput } from '../../render-graph/building.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import type { Pair, Scalar } from '../../shaders/shared/records.ts'
import { sizeOf } from '../../shaders/shared/screen.ts'

const name = 'depth-of-field'

// Depth reconstruction can put a sharp surface slightly in front of the focal plane.
const blur = (size: Scalar) => smoothstep(0.1, 1, size)

export function focusFilm(owner: RenderOwner, settings: PassSettings, nodes: RenderNode[], image: string) {
  const mode = settings.depthOfField
  if (!settings.hdr || !mode || mode === 'off') return image
  const { node } = depthOfField(owner, mode, image)
  bypassInput.set(node, image)
  nodes.push(node)
  return name
}

export function focusScreen(owner: RenderOwner, settings: PassSettings, scene: readonly RenderNode[], source: string) {
  const mode = settings.depthOfField
  if (!mode || mode === 'off' || scene.some((node) => node.name === name)) return
  return depthOfField(owner, mode, source, 'rgba8unorm')
}

function depthOfField(
  owner: RenderOwner,
  mode: 'photo' | 'always',
  source: string,
  format: 'rgba16float' | 'rgba8unorm' = 'rgba16float',
) {
  const { targets } = owner
  const { width, height } = targets.get(source).description
  targets.add(name, {
    size: { width, height },
    format,
    filter: 'linear',
  })
  const near = uniform(0.1),
    far = uniform(400),
    orthographic = uniform(false)
  const distance = uniform(1),
    range = uniform(1),
    radius = uniform(1)
  let active = false

  function circle(depth: Scalar) {
    const span = far.sub(near).mul(depth)
    const viewZ = orthographic.select(near.add(span), near.mul(far).div(far.sub(span)))
    return viewZ.sub(distance).div(range).clamp(-1, 1).mul(radius).toVar()
  }

  function gather(image: TextureNode, depth: TextureNode) {
    const taps = 128
    const pixel = screenCoordinate.xy.floor()
    const limit = sizeOf(image).sub(1)
    const depthLimit = sizeOf(depth).sub(1)
    function at(point: Pair) {
      const coord = point.add(0.5).mul(sizeOf(depth)).div(sizeOf(image)).min(depthLimit)
      return circle(textureLoad(depth, ivec2(coord)).r)
    }
    const centre = textureLoad(image, ivec2(pixel)).toVar()
    const focus = at(pixel)
    const background = vec4(0).toVar()
    const foreground = vec4(0).toVar()
    const varies = bool(false).toVar()
    Loop(taps, ({ i }) => {
      // Vogel disc. Fetch colour and depth at the same texel to avoid mixing across silhouettes.
      const angle = float(i).mul(2.39996323)
      const offset = vec2(angle.cos(), angle.sin()).mul(float(i).add(0.5).div(taps).sqrt(), radius)
      const point = pixel.add(offset.round()).clamp(vec2(0), limit).toVar()
      const colour = textureLoad(image, ivec2(point)).rgb.toVar()
      const tap = at(point)
      const separation = offset.length()
      const cover = (size: Scalar) => size.add(0.5).sub(separation).saturate().mul(blur(size))
      const front = cover(tap.negate())
      const back = focus
        .lessThan(0)
        .select(tap.greaterThanEqual(0).select(cover(focus.negate()), 0), cover(tap.min(focus)))
      const contributes = back.add(front).greaterThan(0)
      varies.assign(varies.or(contributes.and(colour.notEqual(centre.rgb).any())))
      background.addAssign(vec4(colour, 1).mul(back))
      foreground.addAssign(vec4(colour, 1).mul(front))
    })
    const average = (sum: typeof foreground) => sum.rgb.div(sum.a.greaterThan(0).select(sum.a, 1))
    const behind = background.a.greaterThan(0).select(average(background), centre.rgb)
    // A single partial tap must not replace a sharp silhouette with its background.
    const resolved = smoothstep(1, 2, focus.negate())
    const foregroundColour = average(foreground)
    const unresolved = mix(mix(centre.rgb, behind, blur(focus)), foregroundColour, foreground.a.div(taps).saturate())
    const resolvedColour = mix(
      behind,
      foregroundColour,
      foreground.a.div(background.a.add(foreground.a).max(1)).saturate(),
    )
    // A rounded average of identical taps can change a neighbouring pixel during sharpening.
    return varies.select(vec4(mix(unresolved, resolvedColour, resolved), centre.a), centre)
  }

  const node: RenderNode = {
    name,
    reads: [source, 'depth'],
    writes: [name],
    when({ photo, camera }) {
      active = (mode === 'always' || photo || !!camera.cutscene) && (camera.focusStrength ?? 1) > 0
      return active
    },
    build(context) {
      const image = context.read(source) as TextureNode
      const depth = context.read('depth') as TextureNode
      return { [name]: Fn(() => gather(image, depth))() }
    },
    update({ camera }) {
      near.value = camera.near
      far.value = camera.far
      orthographic.value = camera.projection.type === 'orthographic'
      distance.value = camera.focusDistance ?? distance3D(camera.position3D, camera.target3D)
      range.value = Math.max(0.5, distance.value / 2)
      const aperture = camera.physical?.aperture ?? 2.8
      radius.value = Math.min(12, height / (28 * aperture)) * clamp(camera.focusStrength ?? 1)
    },
  }
  return { node, active: () => active }
}

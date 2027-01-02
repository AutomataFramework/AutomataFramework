import { Fn, float, ivec2, mix, screenUV, textureLoad, uniform, vec2, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { onScreen, sizeOf } from '../../shaders/shared/screen.ts'
import type { RenderNode } from '../../render-graph/types.ts'

// Screen targets can use nearest filtering. Reconstruct from their four enclosing texels.
function neighbourhood(image: TextureNode) {
  const size = sizeOf(image)
  const point = screenUV.mul(size).sub(0.5).toVar()
  const fraction = point.fract()
  const at = (x: number, y: number) =>
    textureLoad(image, ivec2(point.floor().add(vec2(x, y)).clamp(vec2(0), size.sub(1)))).toVar()
  const left = at(0, 0),
    right = at(1, 0),
    below = at(0, 1),
    diagonal = at(1, 1)
  const current = mix(mix(left, right, fraction.x), mix(below, diagonal, fraction.x), fraction.y).toVar()
  const low = left.min(right).min(below.min(diagonal))
  const high = left.max(right).max(below.max(diagonal))
  return { current, low, high }
}

export function reconstruct(name: string, source: string, history: boolean, velocity: boolean): RenderNode {
  const valid = uniform(false)
  return {
    name,
    reads: history && velocity ? [source, 'velocity'] : [source],
    writes: [name],
    build(context) {
      const image = context.read(source) as TextureNode
      const previous = history ? (context.previous(name) as TextureNode) : undefined
      const motion = history && velocity ? (context.read('velocity') as TextureNode) : undefined
      this.update = () => {
        valid.value = history && !!context.owner.targets.previous(name)
      }
      const resolve = Fn(() => {
        const { current, low, high } = neighbourhood(image)
        const detail = current.sub(low.add(high).mul(0.5)).mul(0.2)
        const sharp = current.add(detail).clamp(low, high)
        if (!previous) return vec4(sharp.rgb, current.a)
        // Engine motion is UV displacement. TAAUNode expects clip-space motion and a camera it can jitter.
        const delta = motion ? motion.sample(screenUV).xy : vec2(0)
        const prior = screenUV.sub(delta).toVar()
        const last = previous.sample(prior).level(float(0)).toVar()
        const difference = last.rgb.sub(current.rgb).abs()
        const confidence = float(1).sub(difference.x.max(difference.y).max(difference.z).mul(4)).saturate()
        const weight = valid.and(onScreen(prior)).select(confidence.mul(0.8), 0)
        return vec4(mix(sharp, last.clamp(low, high), weight).rgb, current.a)
      })
      return { [name]: resolve() }
    },
  }
}

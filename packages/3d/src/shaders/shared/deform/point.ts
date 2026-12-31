import { attribute, instanceIndex, vertexIndex, int, uint, mat3, vec4 } from 'three/tsl'
import type { ShaderContext, ShaderSource } from '@automataframework/core/render'
import type { Node, TextureNode } from 'three/webgpu'
import { attachment } from '../../../geometry/attachment.ts'
import { recordAt, type Triple } from '../records.ts'
import { deltas, morphPoint, type Point } from './morph.ts'
import { unitNormal } from '../light.ts'

type Step = { id: string; stage: 'beforeSkin' | 'afterSkin'; node?(point: Point): Point }
const steps = attachment<ShaderContext, Step[]>()
export function withSteps(source: ShaderSource, nodes: Step[], key: string): ShaderSource {
  return {
    ...source,
    name: source.name + ' deform ' + key,
    get inputs() {
      return [...source.inputs, { name: 'pointData', type: 'texture' as const }]
    },
    build(context) {
      steps.set(context, nodes)
      return source.build(context)
    },
  }
}
export function movePoint(
  context: ShaderContext,
  position: () => Triple,
  skin: Node<'mat4'>,
  splat: boolean,
  order?: Node<'uint'>,
  normal?: () => Triple,
) {
  const effects = steps.get(context)
  if (!effects) return
  const data = recordAt(context.input('pointData') as TextureNode)(int(splat ? (order ?? instanceIndex) : vertexIndex))
  let point: Point = {
    position: position(),
    normal: normal?.() ?? attribute<'vec3'>('normal', 'vec3'),
    region: uint(data.w),
  }
  for (const stage of ['beforeSkin', 'afterSkin'] as const) {
    if (stage === 'afterSkin')
      point = {
        region: point.region,
        position: skin.mul(vec4(point.position, 1)).xyz,
        normal: unitNormal(mat3(skin).mul(point.normal)),
      }
    for (const step of effects)
      if (step.stage === stage && step.node) {
        if (step.node === morphPoint) {
          point = { ...point }
          deltas.set(point, data.xyz)
        }
        point = step.node(point)
      }
  }
  return point
}

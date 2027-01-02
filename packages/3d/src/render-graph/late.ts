import type { Camera, Scene } from 'three/webgpu'
import { attachment } from '../geometry/attachment.ts'
import type { FrameView3D, NodeContext, RenderNode, ScenePass } from './types.ts'

export type CardLayer = { draw(camera: Camera, frame: FrameView3D): number; destroy(): void }
export type LateLayer = CardLayer & { active(frame: FrameView3D): boolean }
export const lateLayers = attachment<Pick<RenderNode, 'name'>, LateLayer>()
export const lateState = { blend: 'over', depth: { test: true, write: false } } as const
export const noLateDraw = 'no late draw'
const cardPass = Symbol('late cards')
export const isLate = (node: object) => cardPass in node
export const hasLate = (frame: FrameView3D) => !!frame.draws.late?.some((group) => group.draws.length)

export function lateCards(
  after: string,
  colour: string,
  scene?: Scene,
  layer?: (context: NodeContext) => CardLayer,
  viewport?: ScenePass['viewport'],
): RenderNode {
  const name = 'late-cards'
  const node: RenderNode & { [cardPass]: true } = {
    name,
    after: [after],
    reads: ['depth'],
    writes: [colour],
    [cardPass]: true,
    // Emitters submit directly to the card scene during the forward pass.
    when: (frame) => !!scene?.children.length || hasLate(frame),
    build(context) {
      const pass: ScenePass & { layer?: CardLayer } = {
        name,
        draws: 'late',
        colour,
        ...(scene && { scene }),
        ...(viewport && { viewport }),
      }
      if (layer) pass.layer = layer(context)
      return context.scene(pass)
    },
  }
  return node
}

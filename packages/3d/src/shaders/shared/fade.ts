import { Fn, float, ivec2, screenCoordinate, textureLoad } from 'three/tsl'
import { WebGLCoordinateSystem, type Node, type NodeBuilder, type TextureNode } from 'three/webgpu'

/** The depth of a place that a program gave as a clip position. WebGL2 counts its clip depth from -1. */
export const clipDepth = (clip: Node<'vec4'>) =>
  Fn((builder: NodeBuilder) => {
    const depth = clip.z.div(clip.w)
    return builder.renderer.coordinateSystem === WebGLCoordinateSystem ? depth.mul(0.5).add(0.5) : depth
  })()

/** Whether the solid scene lies in front of this pixel, or at the same depth. A thing that fades is drawn over a copy. */
export const behindScene = (scene: TextureNode, clip: Node<'vec4'>) =>
  clipDepth(clip).greaterThanEqual(float(textureLoad(scene, ivec2(screenCoordinate.xy)).r))

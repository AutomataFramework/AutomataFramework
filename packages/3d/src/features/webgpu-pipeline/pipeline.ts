import type { Program3D } from '../backend/backend.ts'
import { skinLayout3D } from '../webgpu-skin/buffers.ts'
declare const GPUShaderStage: Record<'FRAGMENT', number>
const colourFormat = 'rgba8unorm'
const ownerFormat = 'r16uint'
const depthFormat = 'depth24plus'
export function pipeline(device: GPUDevice, program: Program3D, mode?: 'depth' | 'blend') {
  const module = device.createShaderModule({ code: program.wgsl })
  const writing = program.pass === 'write'
  const splat = program.pass === 'splat'
  const surfaces = splat || writing || program.pass === 'mesh'
  const layout: GPUVertexBufferLayout = {
    arrayStride: writing ? 24 : 44,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' },
    ],
  }
  if (splat) {
    layout.arrayStride = 64
    layout.stepMode = 'instance'
    layout.attributes = [0, 1, 2, 3, 4].map((shaderLocation) => ({
      shaderLocation,
      offset: 12 * shaderLocation,
      format: shaderLocation === 4 ? 'float32x4' : 'float32x3',
    }))
  } else if (!writing)
    layout.attributes = [
      ...layout.attributes,
      { shaderLocation: 2, offset: 24, format: 'float32x2' },
      { shaderLocation: 3, offset: 32, format: 'float32x3' },
    ]
  const targets: GPUColorTargetState[] = [{ format: colourFormat }]
  if (surfaces) targets.push({ format: ownerFormat })
  const blending = mode === 'blend'
  // Coplanar splats can both pass equal. Only the first may blend.
  const stencil: GPUStencilFaceState = { compare: 'equal', passOp: 'zero' }
  const blend: GPUBlendComponent = { srcFactor: 'constant', dstFactor: 'one-minus-constant' }
  if (mode === 'depth') targets.length = 0
  if (blending) {
    targets[0]!.blend = { color: blend, alpha: blend }
    targets[1]!.writeMask = 0
  }
  return device.createRenderPipeline({
    layout:
      program.pass === 'present'
        ? device.createPipelineLayout({
            bindGroupLayouts: [
              device.createBindGroupLayout({
                entries: [
                  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
                  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
                  { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'uint' } },
                  { binding: 3, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
                ],
              }),
            ],
          })
        : 'auto',
    vertex: { module, buffers: program.skinned ? [layout, skinLayout3D(splat)] : surfaces ? [layout] : [] },
    fragment: { module, targets },
    primitive: { topology: splat ? 'triangle-strip' : writing ? 'point-list' : 'triangle-list' },
    ...(surfaces
      ? ({
          depthStencil: {
            format: mode ? 'depth24plus-stencil8' : depthFormat,
            depthWriteEnabled: !blending,
            ...(blending && { stencilFront: stencil, stencilBack: stencil }),
            depthCompare: blending ? 'equal' : writing ? 'always' : 'less',
          },
        } as const)
      : {}),
  })
}

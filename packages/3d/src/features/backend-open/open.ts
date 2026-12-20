import { webgpuBackend3D } from '../backend-webgpu/device.ts'
import { webgl2Backend3D } from '../backend-webgl2/context.ts'
import type { GraphicsBackend3D } from '../backend/backend.ts'
async function requestDevice() {
  try {
    const adapter = await navigator.gpu?.requestAdapter()
    return await adapter?.requestDevice()
  } catch {
    return undefined
  }
}

export async function openBackend3D(canvas: HTMLCanvasElement): Promise<GraphicsBackend3D> {
  const device = await requestDevice()
  if (device) {
    const context = canvas.getContext('webgpu')
    if (context && 'configure' in context) return webgpuBackend3D(context, device)
    device.destroy()
  }
  const context = canvas.getContext('webgl2', { antialias: false, alpha: false })
  if (context) return webgl2Backend3D(context)
  throw new Error('This game needs 3D graphics. Try another browser or turn on hardware acceleration.')
}

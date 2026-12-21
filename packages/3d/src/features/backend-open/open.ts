import { webgpuBackend3D } from '../backend-webgpu/device.ts'
import { webgl2Backend3D } from '../backend-webgl2/context.ts'
import type { GraphicsBackend3D } from '../backend/index.ts'
import { attachNative3D } from '../backend-native/native.ts'
async function requestDevice() {
  try {
    const adapter = await navigator.gpu?.requestAdapter()
    if (!adapter) return
    const optional: GPUFeatureName[] = ['timestamp-query', 'indirect-first-instance']
    return await adapter.requestDevice({
      requiredFeatures: optional.filter((feature) => adapter.features.has(feature)),
    })
  } catch {
    return undefined
  }
}

export async function openBackend3D(canvas: HTMLCanvasElement): Promise<GraphicsBackend3D> {
  const device = await requestDevice()
  if (device) {
    const context = canvas.getContext('webgpu')
    if (context && 'configure' in context)
      return attachNative3D((pool, account) => webgpuBackend3D(context, device, pool, account), {
        kind: 'webgpu',
        device,
        context,
      })
    device.destroy()
  }
  const context = canvas.getContext('webgl2', { antialias: false, alpha: false })
  if (context) return attachNative3D((pool) => webgl2Backend3D(context, pool), { kind: 'webgl2', gl: context })
  throw new Error('This game needs 3D graphics. Try another browser or turn on hardware acceleration.')
}

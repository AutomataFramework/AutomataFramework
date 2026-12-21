export function gpuTiming3D(device?: GPUDevice) {
  const supported = device?.features.has('timestamp-query') ?? false
  return {
    supported,
    milliseconds(start: number, end: number, timestamps?: BigUint64Array) {
      if (supported && timestamps?.length === 2 && timestamps[1]! > timestamps[0]!)
        return Number(timestamps[1]! - timestamps[0]!) / 1e6
      return end - start
    },
  }
}

import type { Resources3D } from '../frame-targets/resources.ts'
declare const GPUBufferUsage: Record<'QUERY_RESOLVE' | 'COPY_SRC' | 'COPY_DST' | 'MAP_READ', number>
declare const GPUMapMode: { READ: number }
export function passTimer3D(device: GPUDevice, resources: Resources3D, report?: (ms: number) => void) {
  const timer = gpuTiming3D(device)
  if (!timer.supported || !report) return
  const querySet = resources.keep(device.createQuerySet({ type: 'timestamp', count: 2 }), 16, (value) =>
    value.destroy(),
  )
  const buffer = (usage: number) =>
    resources.keep(device.createBuffer({ size: 16, usage }), 16, (value) => value.destroy())
  const resolved = buffer(GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC)
  const mapped = buffer(GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST)
  let pending = false
  return {
    writes: { querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 },
    resolve(encoder: GPUCommandEncoder) {
      if (pending) return
      encoder.resolveQuerySet(querySet, 0, 2, resolved, 0)
      encoder.copyBufferToBuffer(resolved, 0, mapped, 0, 16)
      pending = true
      return () =>
        mapped.mapAsync(GPUMapMode.READ).then(
          () => {
            const elapsed = timer.milliseconds(0, 0, new BigUint64Array(mapped.getMappedRange()))
            mapped.unmap()
            pending = false
            if (elapsed > 0) report(elapsed)
          },
          () => {
            pending = false
          },
        )
    },
  }
}

// Apply the last completed measurement at the next frame boundary. A query may
// arrive several frames later, including after the caller switched quality.
export function frameClock3D(
  cpu: boolean,
  options: { now?: () => number; timing?: (ms: number) => void; adaptive?: boolean; ultra?: boolean },
  adjust: (ms: number) => unknown,
) {
  const adaptive = options.adaptive ?? options.ultra
  const now = options.now ?? (() => performance.now())
  let elapsed: number | undefined, start: number | undefined
  function sample(ms: number) {
    options.timing?.(ms)
    if (adaptive) elapsed = ms
  }
  const enabled = adaptive || !!options.timing
  return {
    report: enabled && !cpu ? sample : undefined,
    begin() {
      if (elapsed !== undefined) {
        const ms = elapsed
        elapsed = undefined
        adjust(ms)
      }
      if (enabled && cpu) start = now()
    },
    end() {
      if (start === undefined) return
      const duration = now() - start
      start = undefined
      sample(duration)
    },
  }
}

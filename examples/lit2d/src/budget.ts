import type { Stage3D } from '@automataframework/3d'

// Keep the first second of pipeline and texture setup outside the 600 consecutive frame intervals.
export function frameBudget(look: Stage3D, canvas: HTMLCanvasElement) {
  const intervals: number[] = []
  const gpu: number[] = []
  let warmup = 60
  let previous = 0
  return (time: number) => {
    if (intervals.length === 600) return
    if (warmup > 0) warmup--
    else {
      intervals.push(time - previous)
      const trace = look.trace3D()
      const scene = trace.find((entry) => entry.node === 'forward')?.gpuMilliseconds
      const shadow = trace.find((entry) => entry.node === 'shadow')?.gpuMilliseconds
      if (scene !== undefined && shadow !== undefined) gpu.push(scene + shadow)
      if (intervals.length === 600) {
        const result = {
          width: canvas.width,
          height: canvas.height,
          frameMilliseconds: report(intervals),
          sceneAndShadowGpuMilliseconds: report(gpu),
        }
        canvas.dataset.budget = JSON.stringify(result)
        console.info('Lantern Bay', result)
      }
    }
    previous = time
  }
}

function report(samples: number[]) {
  samples.sort((a, b) => a - b)
  const at = (share: number) => Number(samples[Math.ceil(share * samples.length) - 1]!.toFixed(3))
  return samples.length ? { samples: samples.length, median: at(0.5), p95: at(0.95), max: at(1) } : undefined
}

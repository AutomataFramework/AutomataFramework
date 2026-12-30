import type { RenderOwner, RenderTexture } from '@automataframework/core/render'

const repeats = [1, 2, 4, 8]
const ascending = (a: number, b: number) => a - b
export function median(times: number[]) {
  const sorted = times.toSorted(ascending)
  return (sorted[Math.floor((times.length - 1) / 2)]! + sorted[Math.floor(times.length / 2)]!) / 2
}

export function slope(times: number[]) {
  const mean = repeats.reduce((sum, n) => sum + n, 0) / repeats.length
  const variance = repeats.reduce((sum, n) => sum + (n - mean) ** 2, 0)
  return repeats.reduce((sum, n, index) => sum + (n - mean) * times[index]!, 0) / variance
}

const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))

// This canvas has one owner. Observe allocations as well as bytes, so replacement at constant size is visible.
function track(owner: RenderOwner) {
  const { texture, buffer, target, renderTexture } = owner
  const passes = new WeakMap<RenderTexture['target'], string>()
  const made = { textures: 0, buffers: 0 }
  let width = 0,
    height = 0
  owner.texture = (...args) => {
    made.textures++
    return texture(...args)
  }
  owner.buffer = (...args) => {
    made.buffers++
    return buffer(...args)
  }
  owner.target = (colours, depth) => {
    const result = target(colours, depth)
    if (depth?.name === 'radial map') passes.set(result, depth.name)
    return result
  }
  owner.renderTexture = (name, description) => {
    made.textures += 1 + Number(!!description.depth) + Number(!!description.owner)
    const result = renderTexture(name, description)
    if (['ground shadow', 'receivers', 'lit stage'].includes(name)) passes.set(result.target, name)
    if (name === 'lit stage') {
      width = description.width
      height = description.height
    }
    return result
  }
  function usage() {
    const { textures, attributes, indexAttributes, uniformBuffers, readbackBuffers } = owner.renderer.info.memory
    return { textures, buffers: attributes + indexAttributes + uniformBuffers + readbackBuffers, bytes: owner.bytes() }
  }
  return { passes, made, usage, size: () => ({ width, height }) }
}

function observe({ renderer }: RenderOwner, passes: ReturnType<typeof track>['passes']) {
  const { backend } = renderer
  const queries: ReturnType<typeof backend.endTimer>[] = []
  let timing = false
  const render = renderer.render.bind(renderer)
  const counts = new Map<string, number>()
  let count = 1,
    start = 0,
    cpu = 0
  renderer.render = (scene, camera) => {
    const current = renderer.getRenderTarget()
    const name = current && passes.get(current)
    if (!name) return render(scene, camera)
    if (name === 'radial map') cpu = performance.now() - start
    if (name === 'ground shadow') cpu += performance.now() - start
    const query = timing ? backend.beginTimer() : null
    try {
      for (let index = 0; index < count; index++) render(scene, camera)
    } finally {
      if (query) queries.push(backend.endTimer(query))
    }
    if (name === 'radial map') start = performance.now()
    counts.set(name, (counts.get(name) ?? 0) + count)
  }
  return {
    start() {
      start = performance.now()
    },
    prepare: () => cpu,
    sample(draw: () => void, repeat: number, query = false) {
      counts.clear()
      queries.length = 0
      timing = query
      count = repeat
      try {
        draw()
        if (counts.size !== 4 || [...counts.values()].some((value) => value !== count))
          throw Error('Expected four light passes per repeat.')
        return Promise.all(queries)
      } finally {
        count = 1
        timing = false
      }
    },
  }
}

// Query each pass separately so the scene draw between shadows and receivers is excluded.
async function gpuTime(owner: RenderOwner, draw: () => void, sample: ReturnType<typeof observe>['sample']) {
  const { renderer } = owner
  const readings: number[] = []
  for (let frame = 0; frame < 5; frame++) {
    // oxlint-disable-next-line no-await-in-loop -- release each frame's queries before submitting more
    const times = await sample(draw, 1, true)
    if (times.length !== 4 || times.some((time) => !time)) break
    readings.push(times.reduce((total, time) => total + time!.delta, 0))
  }
  if (readings.length === 5) return { method: 'timer query', milliseconds: median(readings) }
  async function drain() {
    if (owner.gpu.api === 'webgl2') (renderer.getContext() as unknown as WebGL2RenderingContext).finish()
    else await (renderer.backend as unknown as { device: GPUDevice }).device.queue.onSubmittedWorkDone()
  }
  const samples = repeats.map(() => [] as number[])
  await drain()
  for (let round = 0; round < 5; round++) {
    for (const [index, repeat] of repeats.entries()) {
      const before = performance.now()
      void sample(draw, repeat)
      // oxlint-disable-next-line no-await-in-loop -- each sample ends when its own GPU commands finish
      await drain()
      samples[index]!.push(performance.now() - before)
    }
  }
  return { method: 'fitted', milliseconds: slope(samples.map(median)) }
}

export function instrument(owner: RenderOwner, advance = nextFrame) {
  const { usage, made, size, passes } = track(owner)
  const { start, prepare, sample } = observe(owner, passes)
  async function measure(draw: () => void, frames = 600) {
    if (!Number.isSafeInteger(frames) || frames <= 60) throw new RangeError('Measure at least 61 whole frames.')
    const times: number[] = [],
      preparation: number[] = []
    let baseline = usage()
    let previous = await advance()
    for (let frame = 1; frame <= frames; frame++) {
      draw()
      preparation.push(prepare())
      if (frame === 60) {
        baseline = usage()
        made.textures = made.buffers = 0
      }
      // oxlint-disable-next-line no-await-in-loop -- count consecutive presentation intervals
      const now = await advance()
      times.push(now - previous)
      previous = now
    }
    const last = usage()
    const allocations = { ...made }
    const gpu = await gpuTime(owner, draw, sample)
    return {
      ...size(),
      frames: times.length,
      median: median(times),
      p95: times.toSorted(ascending)[Math.floor(times.length * 0.95) - 1]!,
      prepare: median(preparation),
      gpu,
      allocations,
      baseline,
      last,
    }
  }
  return { start, measure }
}

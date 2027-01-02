import type { Game, OpenStage, newState, step, hashState } from '@automataframework/core'
import type { Stage3D } from '@automataframework/3d'
import type { LookControls } from '@automataframework/3d/look'
import type { plainData } from './plain-data.ts'

declare global {
  interface Window {
    corpus: {
      game: Game<unknown>
      stage: Awaited<ReturnType<OpenStage>>
      first?: string
      restoreRenderer(): Promise<void>
      listen(): void
      newState: typeof newState
      step: typeof step
      hashState: typeof hashState
    }
    inspectData: typeof plainData
    passes: string[]
    programs: Promise<string>[]
    activeQuality?: () => string | undefined
    unifyModern?: Pick<LookControls, 'update' | 'frameTime'>
    device?: GPUDevice
  }
}

export function instrument({ webgl, timing }: { webgl: boolean; timing: boolean }) {
  if (webgl) Object.defineProperty(navigator, 'gpu', { value: undefined })
  window.passes = []
  window.programs = []
  if (navigator.gpu) {
    const request = GPUAdapter.prototype.requestDevice
    GPUAdapter.prototype.requestDevice = async function (descriptor) {
      window.device = await request.call(this, descriptor)
      return window.device
    }
    if (timing) return
    const commands = GPUCommandEncoder.prototype
    const render = commands.beginRenderPass
    const compute = commands.beginComputePass
    commands.beginRenderPass = function (descriptor) {
      const count = Array.from(descriptor.colorAttachments).length
      window.passes.push('render ' + (descriptor.label || (count === 0 ? 'shadow' : count === 1 ? 'screen' : 'scene')))
      return render.call(this, descriptor)
    }
    commands.beginComputePass = function (descriptor) {
      window.passes.push('compute ' + (descriptor?.label ?? 'unlabelled'))
      return compute.call(this, descriptor)
    }
  }
  const graphics = WebGL2RenderingContext.prototype
  const draw = graphics.drawArrays
  const instanced = graphics.drawArraysInstanced
  const programs = new Map<WebGLProgram, number>()
  const current = new WeakMap<WebGL2RenderingContext, WebGLProgram>()
  const use = graphics.useProgram
  graphics.useProgram = function (program) {
    if (program) current.set(this, program)
    use.call(this, program)
  }
  function record(gl: WebGL2RenderingContext, count: number) {
    const program = current.get(gl)!
    if (!programs.has(program)) {
      programs.set(program, programs.size)
      const sources = gl.getAttachedShaders(program)!.map((shader) => gl.getShaderSource(shader))
      const bytes = new TextEncoder().encode(JSON.stringify(sources))
      window.programs.push(crypto.subtle.digest('SHA-256', bytes).then((hash) => new Uint8Array(hash).toHex()))
    }
    window.passes.push('program ' + programs.get(program) + ' x' + count)
  }
  graphics.drawArrays = function (mode, first, count) {
    record(this, count)
    draw.call(this, mode, first, count)
  }
  graphics.drawArraysInstanced = function (mode, first, count, instances) {
    record(this, count * instances)
    instanced.call(this, mode, first, count, instances)
  }
}

export const lateCardGames = new Set([
  'camera',
  'capsule',
  'looks',
  'modern',
  'orbit',
  'pose',
  'props',
  'sectors',
  'troupe',
  'world',
])

// Modern renders the cards once, then composites them with the tier's bloom chain.
export const lateCardPasses = new Map([...lateCardGames].map((name) => [name, name === 'modern' ? 8 : 1]))
for (const backend of ['webgpu', 'webgl2'])
  for (const look of ['plain', 'automata', 'vintage', 'modern'])
    for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
      const modern = backend === 'webgl2' ? 2 : { low: 2, medium: 8, high: 10, ultra: 14 }[tier]
      lateCardPasses.set([backend, look, tier].join('/'), look === 'modern' ? modern : 1)
    }

export type Run = {
  name: string
  timing: boolean
  quality: 1 | 2 | 3
  ultra?: boolean
  look?: string
  picture?: boolean
  gallery?: { tick?: number; pitch?: number; yaw?: number; settle?: number }
  cardPasses?: number | undefined
}

export async function play({ name, timing, quality, ultra, look, picture, cardPasses, gallery }: Run) {
  const { game, stage, first, newState, step, hashState } = window.corpus
  const scene = stage as typeof stage & Stage3D
  const modern =
    window.unifyModern ?? (Reflect.get(window, '__automata3D') as unknown as { look?: LookControls } | undefined)?.look
  if (ultra && look === 'vintage') stage.looks!.setQuality('ultra')
  else if (ultra) {
    await modern!.update({ ultra: true, touch: false, adaptive: false })
    stage.looks!.setQuality('low')
  } else stage.looks?.setQuality(quality === 1 ? 'low' : quality === 2 ? 'medium' : 'high')
  stage.fit(640, 360)
  const start = () => newState(game, { players: 1, seed: 20261222, ...(first && { episode: first }) })
  let state = start()
  function tick() {
    const move: [number, number] = state.tick < 8 ? [0.6, 0.8] : [0, 0]
    state = step(game, state, [{ down: state.tick === 2 ? ['jump'] : [], sticks: { move } }])
  }
  const draw = () => stage.draw(game, state)
  if (timing) {
    const finish = async () => {
      if (window.device) await window.device.queue.onSubmittedWorkDone()
      else stage.canvas.getContext('webgl2')?.finish()
    }
    const sample = async () => {
      state = start()
      const before = performance.now()
      for (let i = 0; i < 120; i++) tick()
      const tickMs = (performance.now() - before) / 120
      const begin = performance.now()
      for (let i = 0; i < 3; i++) draw()
      await finish()
      return { tickMs, frameMs: (performance.now() - begin) / 3 }
    }
    await sample()
    const samples: Awaited<ReturnType<typeof sample>>[] = []
    // oxlint-disable-next-line no-await-in-loop -- each sample waits for the previous GPU work.
    for (let i = 0; i < 5; i++) samples.push(await sample())
    const median = (field: 'tickMs' | 'frameMs') => samples.map((row) => row[field]).toSorted((a, b) => a - b)[2]!
    return { times: { tickMs: median('tickMs'), frameMs: median('frameMs') } }
  }
  const hashes: string[] = []
  const findings = new Set<string>()
  for (let i = 0; i <= 12; i++) {
    if (i) tick()
    for (const issue of window.inspectData(state.game, name)) findings.add(issue)
    hashes.push(hashState(state))
  }
  if (look) stage.looks!.choose(look)
  if (gallery) {
    const { tick: time, settle = 0, ...camera } = gallery
    if (time !== undefined) state.tick = time
    Object.assign(state.game as object, camera)
    for (let index = 0; index < settle; index++) draw()
  }
  if (ultra && look === 'modern') {
    draw()
    stage.looks!.setQuality('high')
    draw()
    for (let i = 0; i < 120; i++) modern!.frameTime(8)
  }
  window.passes.length = 0
  draw()
  if (ultra && look === 'modern' && window.activeQuality!() !== 'ultra') throw Error('Ultra did not activate')
  const passes = window.passes.slice()
  const renderer = stage.rendererName()
  if (!look) {
    state = start()
    window.corpus.listen()
    for (const [index, expected] of hashes.entries()) {
      if (index) tick()
      if (hashState(state) !== expected) throw Error(name + ' changed with listeners at tick ' + index)
    }
  }
  const data = { hashes, findings: [...findings] }
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- Playwright serializes this function in isolation.
  async function digest(values: Uint8Array | Uint16Array | Float32Array | Uint8ClampedArray) {
    const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength)
    const hash = await crypto.subtle.digest('SHA-256', bytes.slice())
    return new Uint8Array(hash).toHex()
  }
  const canvas = document.createElement('canvas')
  canvas.width = stage.canvas.width
  canvas.height = stage.canvas.height
  const context = canvas.getContext('2d')!
  context.drawImage(stage.canvas, 0, 0)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  if (!pixels.some(Boolean)) throw Error('Blank presented frame in ' + name)
  if (!scene.readTargets3D)
    return {
      data,
      frame: { renderer, width: canvas.width, height: canvas.height, presented: await digest(pixels), passes },
    }
  const { width, height, colour, owner, depth } = await scene.readTargets3D()

  const traces = scene.trace3D()
  const cards = traces.filter((row) => row.node === 'late-cards')
  const card = cards[0]
  if (cards.length !== 1 || !card) throw Error('Expected one late-cards node in ' + name)
  if (cardPasses !== undefined) {
    if (card.skipped || card.passes !== cardPasses || !(card.draws > 0 && card.triangles > 0))
      throw Error('Expected ' + cardPasses + ' late-cards passes in ' + name + ', got ' + card.passes)
  } else if (!card.skipped || card.reason !== 'no late draw' || card.passes || card.draws || card.triangles)
    throw Error('Expected one idle late-cards pass in ' + name)
  if (!passes.length || !colour.some(Boolean)) throw Error('Missing draws or empty colour target')
  const programs = await Promise.all(window.programs)
  const order: string[] = []
  for (const pass of passes) {
    const match = /^program (\d+) x(\d+)$/.exec(pass)
    if (!match) order.push(pass)
    else {
      const shader = programs[Number(match[1])]!
      const prior = order.at(-1)
      if (prior?.startsWith(shader)) order[order.length - 1] = prior + ',' + match[2]
      else order.push(shader + ' ' + match[2])
    }
  }
  return {
    data,
    ...(picture && { png: canvas.toDataURL() }),
    frame: {
      renderer,
      width,
      height,
      presented: await digest(pixels),
      colour: await digest(colour),
      owner: await digest(owner),
      depth: await digest(depth),
      passes: order,
      nodes: traces
        .filter((row) => cardPasses !== undefined || row.node !== 'late-cards')
        .map((trace) => ({ node: trace.node, passes: trace.passes, skipped: trace.skipped })),
    },
  }
}

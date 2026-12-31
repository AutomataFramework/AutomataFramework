import { createEngine, createSimulation, drawFrame, hostOf, openRenderer, sharedMap } from '@automataframework/core'
import { createAudio, previewPage } from '@automataframework/core/browser'
import { decode } from './rays.ts'

export const yard = { x: 2, y: 1, z: 4 }
export const hall = { ...yard, z: 8 }
export const listener = { position3D: yard, forward3D: { x: 0, y: 0, z: 1 }, up3D: { x: 0, y: 1, z: 0 } }

export async function renderTone(file: Parameters<typeof decode>[0], frequency: number, closed: boolean) {
  const world = decode(file)
  const doors = sharedMap('doors', world.blockers.closed)
  const engine = createEngine().shared(doors)
  engine.systems({
    onPrepare: [
      world.prepareOcclusion((view) => ({ closed: view.shared(doors).get(), broken: [] }), undefined, engine),
    ],
  })
  const { plan, content } = await engine.build()
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: document.body })
  const context = new OfflineAudioContext(1, 4096, 48000)
  const audio = createAudio(undefined, context)
  try {
    await audio.define({
      kind: 'sound',
      format: 1,
      id: 'tone',
      voice: {
        wave: 'sine',
        hertz: { from: frequency, to: frequency },
        seconds: { attack: 0, hold: 0.1, release: 0 },
      },
    })
    audio.playQueued(simulation)
    audio.play('tone', { position3D: hall, loop: true }, undefined, listener)
    drawFrame(simulation, renderer, 0)
    if (!closed) {
      simulation.shared(doors).setKey('door', false)
      drawFrame(simulation, renderer, 20)
    }
    const report = previewPage(hostOf(simulation.state)).audio!.heard()[0]!
    const samples = (await context.startRendering()).getChannelData(0)
    return { why: report.why, peak: Math.max(...samples.subarray(1024)) }
  } finally {
    audio.dispose()
    renderer.destroy()
    simulation.destroy()
    plan.destroy()
  }
}

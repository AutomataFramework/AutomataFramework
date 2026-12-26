import {
  createSimulation,
  createSimulationHost,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
} from '@automataframework/core'
import { module3D, plainLook3D, render3D } from '@automataframework/3d'
import survival, { showStars } from 'external-extension'
import { scoreSky } from 'external-extension/render'

export async function frame() {
  const scene = module3D({ looks: [plainLook3D()], ...scoreSky })
  const { plan, content } = await engineFor(defineGame({ modules: [survival, scene] })).build({ content: null })
  try {
    using host = createSimulationHost()
    using renderer = await openRenderer(plan, {
      parent: document.body,
      host,
      canvas: document.createElement('canvas'),
      read: async (path) => {
        throw Error(path)
      },
      manifest: {
        format: 1,
        id: 'sky',
        name: 'Sky',
        size: [32, 32],
        languages: ['en'],
        start: 'play',
        assets: [],
        content: [],
      },
    })
    using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
    const stage = renderer.shared(render3D)
    stage.setLook({ filters: [{ id: 'stars', name: 'stars', settings: {}, on: true }] })
    drawFrame(simulation, renderer)
    const trace = stage
      .trace3D()
      .filter((row) => !row.skipped && row.draws)
      .map((row) => row.node)
    const on = await stage.readScreen3D()
    host.flags = { [showStars.id]: false }
    drawFrame(simulation, renderer)
    const off = await stage.readScreen3D()
    return {
      trace,
      shaders: scene.offers?.shaders,
      sky: [...new Set(off.filter((_, i) => i % 4 === 2))],
      lights: [...new Set(on.filter((_, i) => i % 4 === 0))],
      dark: off.every((value, i) => i % 4 !== 0 || value === 0),
      stable: off.every((value, i) => i % 4 < 2 || value === on[i]),
    }
  } finally {
    plan.destroy()
  }
}

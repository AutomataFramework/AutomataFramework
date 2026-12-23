import { playFixture } from '../../lib/play.ts'

import { scene, settings } from './game.ts'
const query = new URLSearchParams(location.search)
const surface = query.get('surface') === 'mesh' ? 'mesh' : 'splat'
const frame = { ticks: 0, distance: 4.09 }
const game = scene(frame)
const manifest = { ...settings, content: [{ ...settings.content[0]!, path: surface + '.json' }] }
const stage = await playFixture(game, { manifest })
stage.pause()
stage.limitPixelRatio(1)
stage.fit(320, 180)
Object.assign(window, {
  async renderWave(ticks: number, distance: number) {
    frame.distance = distance
    frame.ticks = ticks
    stage.drawNow()
    const { owner } = await stage.readTargets3D()
    return { backend: stage.rendererName3D(), mask: new Uint8Array(owner.buffer).toBase64() }
  },
})

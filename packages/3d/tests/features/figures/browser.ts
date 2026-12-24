import { rasterBackend3D } from '../../lib/reference-backend.ts'
import { sharedFigures } from './shared.ts'
import { playFixture } from '../../lib/play.ts'

import { compare } from '../../lib/fixture.ts'
import { reference, scene, settings } from './game.ts'

const extensions: string[] = []
const previous = WebGL2RenderingContext.prototype.getExtension
WebGL2RenderingContext.prototype.getExtension = new Proxy(previous, {
  apply(target, receiver, args) {
    extensions.push(args[0])
    return Reflect.apply(target, receiver, args)
  },
})
async function open(hardware: boolean) {
  const time: { ticks: number; crate?: number } = { ticks: 0 }
  const stage = await playFixture(scene(time), { manifest: settings })
  stage.pause()
  stage.limitPixelRatio(1)
  stage.fit(320, 180)
  const expected = await reference(async (path) => (await fetch(path)).blob(), rasterBackend3D(hardware))
  return async (ticks: number, crate?: number) => {
    time.ticks = ticks
    if (crate) time.crate = crate
    else delete time.crate
    stage.drawNow()
    const targets = await stage.readTargets3D()
    const { owner, depth } = targets
    const centre = 90 * 320 + 187
    return {
      backend: stage.rendererName3D(),
      extensions,
      centre: owner[centre],
      depth: depth[centre],
      errors: crate ? undefined : compare(targets, await expected(ticks)),
      mask: new Uint8Array(owner.buffer).toBase64(),
    }
  }
}
const games: Awaited<ReturnType<typeof open>>[] = []
const figures = {
  shared: sharedFigures,
  async start(hardware: boolean) {
    games.push(await open(hardware))
  },
  draw(index: number, ticks: number, crate?: number) {
    return games[index]!(ticks, crate)
  },
}
Object.assign(window, { figures })
export type FiguresPage = typeof figures

import type { Manifest } from '@automataframework/core'
import { filterAccess, filterRunner, paletteSnapFilter } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'

const paper = { format: 1, kind: 'palette', id: 'inks', colours: ['#000000', '#ffffff'] }
const snap = { id: 'ink', name: 'paletteSnap', settings: { palette: paper.id }, on: true }
const manifest: Manifest = {
  format: 1,
  id: 'test',
  name: 'Test',
  size: [256, 4],
  start: 'play',
  languages: ['en'],
  content: [{ id: paper.id, path: 'inks.json', kind: 'palette' }],
  assets: [],
}

export function paletteRunner(api: Api) {
  return withOwner(api, async (owner) => {
    const frame = { width: 256, height: 4, tick: 0, tickProgress: 0, milliseconds: 0 }
    const ramp = owner.texture('ramp', { ...frame, format: 'rgba8unorm', use: ['read'] })
    const grey = Uint8Array.from({ length: 4096 }, (_, i) => (i % 4 === 3 ? 255 : Math.floor(i / 4) % 256))
    ramp.write(grey)
    const filter = await paletteSnapFilter.open!(manifest, async () => new Blob([JSON.stringify(paper)]))
    async function capture(dither?: number) {
      const settings = dither === undefined ? snap.settings : { ...snap.settings, dither }
      const runner = filterRunner(owner, [filter], [{ ...snap, settings }])
      try {
        const pixels = await owner.read(runner.draw(ramp, frame, filterAccess()))
        return Array.from(pixels.filter((_, index) => index % 4 === 0))
      } finally {
        runner.destroy()
      }
    }
    try {
      return { exact: await capture(), half: await capture(0.5), full: await capture(1), repeat: await capture(1) }
    } finally {
      ramp.destroy()
    }
  })
}

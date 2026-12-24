import { hostOf } from '@automataframework/core'
import { playFixture } from '../../lib/play.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { drawBox3D, drawScene3D, camera3D } from '../../../src/index.ts'
import { sceneKinds3D, resolveScene3D } from '../../../src/scene.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { courtyard } from '../../fixtures/scenes/courtyard.ts'
import data from '../../fixtures/scenes/courtyard.json' with { type: 'json' }
function owners(values: Uint16Array) {
  return [...new Set(values)].filter((value) => value !== 0).toSorted((left, right) => left - right)
}
async function render() {
  let scene = resolveScene3D(courtyard)
  const stage = await playFixture(
    {
      init: () => 0,
      update: (state) => state,
      draw(state) {
        const renderer = fixtureRenderer(hostOf(state))
        camera3D(renderer, { position3D: { x: 0, y: 2, z: 10 }, target3D: { x: 0, y: 1, z: 0 } })
        drawBox3D(renderer, { position3D: { x: 100, y: 0, z: 0 } })
        drawBox3D(renderer, { position3D: { x: -100, y: 0, z: 0 } })
        drawScene3D(renderer, scene)
      },
    },
    { manifest: { ...manifest, assets: [{ kind: 'model3D', id: 'crate', path: 'crate.glb' }] } },
  )
  try {
    stage.fit(...manifest.size)
    stage.drawNow()
    const code = await stage.readTargets3D()
    scene = resolveScene3D(sceneKinds3D.scene3D.schema.parse(data))
    stage.drawNow()
    const json = await stage.readTargets3D()
    const identical = (['owner', 'depth', 'colour'] as const).every(
      (key) => code[key].length === json[key].length && code[key].every((value, index) => value === json[key][index]),
    )
    const visible = owners(code.owner)
    scene.objects.find((item) => item.id === 'box')!.visible = false
    stage.drawNow()
    const hidden = owners((await stage.readTargets3D()).owner)
    return { backend: stage.rendererName3D(), identical, visible, hidden }
  } finally {
    stage.release()
  }
}
Object.assign(window, { renderScene: render })
export type RenderScene = typeof render

import { run3D, drawScene3D, camera3D } from '../../../src/index.ts'
import { sceneKinds3D, resolveScene3D } from '../../../src/scene.ts'
import { manifest } from '../../fixtures/blockout/game.ts'
import { courtyard } from '../../fixtures/scenes/courtyard.ts'
import data from '../../fixtures/scenes/courtyard.json' with { type: 'json' }
async function render() {
  let scene = resolveScene3D(courtyard)
  const stage = await run3D(
    {
      init: () => 0,
      update: (state) => state,
      draw() {
        camera3D({ position3D: { x: 0, y: 2, z: 10 }, target3D: { x: 0, y: 1, z: 0 } })
        drawScene3D(scene)
      },
    },
    { manifest: { ...manifest, assets: [{ kind: 'model3D', id: 'crate', path: 'crate.glb' }] } },
  )
  try {
    stage.fit(...manifest.size)
    stage.drawNow()
    const code = await stage.readTargets3D()
    scene = resolveScene3D(sceneKinds3D.scene3D.parse(data))
    stage.drawNow()
    const json = await stage.readTargets3D()
    const identical = (['owner', 'depth', 'colour'] as const).every(
      (key) => code[key].length === json[key].length && code[key].every((value, index) => value === json[key][index]),
    )
    return { backend: stage.rendererName3D(), identical, visible: new Set(code.owner).size > 2 }
  } finally {
    stage.release()
  }
}
Object.assign(window, { renderScene: render })
export type RenderScene = typeof render

import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { memory } from '../../lib/render-memory.ts'
import { frame } from '../render-graph/frame.ts'
import { graphView } from '../../../src/stage/frame/view.ts'
import { loadLooks } from '../../../src/stage/look/load.ts'
import { selectLook3D } from '../../../src/stage/pipeline-select/select.ts'
import type { LookDefinition, LookState } from '../../../src/look-definition/definition.ts'
import { createLook, modern, vintage } from '../../../src/look.ts'

export const switches = (api: Api) =>
  withOwner(api, async (owner) => {
    const graph = graphView(owner, [], () => 0)
    const states = new Map<LookDefinition, LookState>()
    const looks = [createLook(modern), createLook(vintage)]
    await loadLooks(states, looks, owner, graph.controls, undefined, null, async () => new Blob())
    const selection = selectLook3D(looks, states, 'modern', undefined, owner.gpu)
    selection.frame('low', false)
    const state = selection.state()!
    const { draws, camera } = frame(64, 36)
    graph.sync(selection, 'low')
    function draw(name: string) {
      if (name === 'painted') selection.setLook3D({ lighting: 'painted' })
      else selection.setLook3D(name)
      if (
        selection.frameLook()?.look.lighting !==
        (name === 'modern' ? 'physical' : name === 'vintage' ? 'retro' : 'painted')
      )
        throw Error('Shading switch failed')
      if (selection.state() !== state) throw Error('Look switch replaced the state')
      graph.draw(draws, camera, { postSolid() {}, beforePresent() {} })
      return memory(owner)
    }
    try {
      graph.controls.resize(64, 36)
      const modes = ['modern', 'vintage', 'painted']
      modes.forEach(draw)
      const baseline = modes.map(draw)
      const samples = Array.from({ length: 100 }, (_, index) => draw(modes[index % modes.length]!))
      const bytes = await graph.readScreen()
      return { api: owner.gpu.api, baseline, samples, readback: bytes.length }
    } finally {
      graph.controls.close()
    }
  })

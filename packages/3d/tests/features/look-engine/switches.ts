import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { memory } from '../../lib/render-memory.ts'
import { frame } from '../render-graph/frame.ts'
import { graphView } from '../../../src/stage/frame/view.ts'
import { loadLooks } from '../../../src/stage/look/load.ts'
import { selectLook3D } from '../../../src/stage/pipeline-select/select.ts'
import type { LookDefinition, LookState } from '../../../src/look-definition/definition.ts'
import { modernLook } from '../../../src/modern.ts'
import { vintageLook } from '../../../src/vintage.ts'

export const switches = (api: Api) =>
  withOwner(api, async (owner) => {
    const graph = graphView(owner, [], () => 0)
    const states = new Map<LookDefinition, LookState>()
    const looks = [modernLook(), vintageLook()]
    await loadLooks(states, looks, owner, graph.controls, undefined, null, async () => new Blob())
    const selection = selectLook3D(looks, states, 'modern', undefined, owner.gpu)
    selection.frame('low', false)
    const state = selection.state()!
    const { draws, camera } = frame(64, 36)
    graph.sync(selection, 'low')
    function draw(name: string) {
      selection.setLook3D(name)
      if (selection.state() !== state) throw Error('Look switch replaced the state')
      graph.draw(draws, camera, { postSolid() {}, beforePresent() {} })
      return memory(owner)
    }
    try {
      graph.controls.resize(64, 36)
      draw('modern')
      draw('vintage')
      const baseline = [draw('modern'), draw('vintage')]
      const samples = Array.from({ length: 100 }, (_, index) => draw(index % 2 ? 'vintage' : 'modern'))
      return { api: owner.gpu.api, baseline, samples }
    } finally {
      graph.controls.close()
    }
  })

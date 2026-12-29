import { editorState, editorOverlay, editorPanes, type OverlayScene, type ViewPane } from '../editor/panes.ts'
import { planOf } from '../engine/plan.ts'
import type { Renderer } from '../engine/types.ts'
import type { Rectangle } from '../view/fit-rectangle.ts'
import type { Stage } from '../view/stage.ts'
import { picking, type Picking, type PlacedThing } from '../picking/picking.ts'
import { capture } from '../remote-ports/capture.ts'

type StageView = Stage & {
  look?(): unknown
  setLook?(change: unknown): void
  lowered?(): readonly unknown[]
  trace3D?(): readonly unknown[]
  views?: { owner: { globalUniforms: { names: readonly string[] } } }
}
type Editor = { camera?: unknown; state?: { camera?: unknown }; shapes?(pane?: string): PlacedThing[] }
type Pick = Parameters<Picking['at']>[2] & { x: number; y: number }

export function viewMethods(renderer: Renderer) {
  const { keys } = planOf(renderer.plan)
  function part<Value>(name: string): Value | undefined {
    const key = keys.get(name)
    if (key && 'side' in key) return renderer.shared(key) as Value
  }
  function stage() {
    const active = part<StageView>('render3D') ?? part<StageView>('stage2D')
    if (!active) throw Error('Open a stage first.')
    return active
  }
  function editor() {
    const active = part<Editor>('editor3D') ?? part<Editor>('editor2D')
    if (!active) throw Error('Add the editor module for this stage.')
    return active
  }
  function camera(view: unknown) {
    const active = editor()
    if (active.state) active.state.camera = view
    else active.camera = view
  }
  return {
    'view.camera': camera,
    'view.release': () => camera(null),
    'view.panes': (panes: ViewPane[] | null) => editorPanes(renderer, panes),
    'view.overlay': (scene: OverlayScene | null) => editorOverlay(renderer, scene),
    'view.shapes': ({ paths, pane }: { paths?: string[]; pane?: string } = {}) => {
      if (pane && !editorState(renderer).panes?.some((item) => item.id === pane)) throw Error('Unknown pane.')
      return (editor().shapes?.(pane) ?? []).filter((item) => !paths || paths.includes(item.thing))
    },
    'view.uncovered': (area: Rectangle | null) => stage().setUncoveredArea(area ?? undefined),
    'view.cutAt': ({ pane, height }: { pane: string; height: number | null }) => {
      const panes = editorState(renderer).panes
      if (!panes?.some((item) => item.id === pane && item.view.type === 'plan')) throw Error('Choose a plan pane.')
      editorPanes(
        renderer,
        panes.map((item) => {
          if (item.id !== pane || item.view.type !== 'plan') return item
          const { cutAt: _old, ...view } = item.view
          return Object.assign({}, item, { view: height === null ? view : Object.assign(view, { cutAt: height }) })
        }),
      )
    },
    'render.trace': () => stage().trace3D?.() ?? stage().stats(),
    'render.pick': ({ x, y, ...options }: Pick) => renderer.shared(picking).at(x, y, options),
    'render.capture': (options?: Parameters<typeof capture>[2]) => capture(renderer, stage(), options),
    'render.look': (change?: unknown) => {
      const active = stage()
      if (active.setLook && active.look) {
        if (change !== undefined && change !== null) active.setLook(change)
        return {
          look: active.look(),
          lowered: active.lowered?.() ?? [],
          globalUniforms: active.views?.owner.globalUniforms.names ?? [],
        }
      }
      if (typeof change === 'string') active.looks?.choose(change)
      return { look: active.looks?.current() ?? '', lowered: active.looks?.lowered?.() ?? [] }
    },
  }
}

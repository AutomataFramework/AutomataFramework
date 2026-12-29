import { group, presentationFlag, presentationFlagOn, type Vector3D, type Module } from '@automataframework/core'
import { render, setSecondaryMotion } from '@automataframework/3d'
import { clothCollider, sceneColliders } from './colliders.ts'
import { measurements } from './monitors.ts'
import { clothSheet } from './components/sheet.ts'
export { clothCollider, clothSheet }
export type { ClothSheet } from './components/sheet.ts'

const motion = presentationFlag({ id: 'cloth:motion', label: 'Cloth and hair move', default: true })
/**
 * Creates a cloth module with tick-driven wind and a clock for development samples.
 * @param options - Air velocity in drawing space (metres per second), or speed along +X, by tick and an optional clock in milliseconds.
 */
export function cloth(
  options: { wind?: (tick: number) => number | Vector3D; now?: () => number } = {},
): Module & { reset(): void } {
  let generation = 0
  let createProvider: typeof import('./provider.ts').provider
  return {
    name: 'cloth',
    after: ['3d'],
    offers: { nodes: ['cloth.sheet'], shaders: ['cloth.sheet-step'] },
    presentationFlags: [motion],
    monitors: [
      { id: 'cloth:step', label: 'Cloth step', type: 'graph', unit: 'millisecond' },
      { id: 'cloth:chains', label: 'Live chains', type: 'graph', unit: 'count' },
    ],
    reset() {
      generation++
    },
    async openRenderer() {
      createProvider = (await import('./provider.ts')).provider
    },
    build(engine) {
      const stats = measurements()
      let provider: ReturnType<typeof createProvider>
      const providers = new WeakMap<
        import('@automataframework/core').Renderer,
        { value: typeof provider; generation: number }
      >()
      setSecondaryMotion(engine, {
        id: 'cloth',
        storage: (figure) => provider.storage(figure),
        release(figure) {
          provider.release(figure)
        },
        step(...args) {
          stats.measure(() => provider.step(...args))
        },
      })
      engine.traits(clothCollider, clothSheet).systems({
        onPrepare: [
          group(
            'prepare cloth',
            [
              (view, renderer) => {
                const previous = providers.get(renderer)
                if (!previous) {
                  provider = createProvider(
                    renderer.plan.moduleNames.includes('3d') ? renderer.shared(render) : undefined,
                    options.wind ?? (() => 0),
                    stats.count,
                  )
                  providers.set(renderer, { value: provider, generation })
                } else {
                  provider = previous.value
                  if (previous.generation !== generation) {
                    provider.reset()
                    previous.generation = generation
                  }
                }
                stats.begin(options.now ?? renderer.now)
                provider.prepare(sceneColliders(view), presentationFlagOn(renderer, motion.id))
              },
            ],
            { before: ['*'] },
          ),
        ],
        onTick: [stats.publish],
      })
    },
  }
}
/** Installs spring motion with no wind. */
export default cloth()

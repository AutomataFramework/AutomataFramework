import { group, presentationFlag, presentationFlagOn, type Module } from '@automataframework/core'
import { setSecondaryMotion } from '@automataframework/3d'
import { clothCollider, sceneColliders } from './colliders.ts'
import { measurements } from './monitors.ts'
export { clothCollider }

const motion = presentationFlag({ id: 'cloth:motion', label: 'Cloth and hair move', default: true })
/**
 * Creates a cloth module with tick-driven wind and a clock for development samples.
 * @param options - Horizontal wind by tick and an optional clock in milliseconds.
 */
export function cloth(
  options: { wind?: (tick: number) => number; now?: () => number } = {},
): Module & { reset(): void } {
  let generation = 0
  let springbone: typeof import('./chains/springbone.ts').springbone
  return {
    name: 'cloth',
    after: ['3d'],
    presentationFlags: [motion],
    monitors: [
      { id: 'cloth:step', label: 'Cloth step', type: 'graph', unit: 'millisecond' },
      { id: 'cloth:chains', label: 'Live chains', type: 'graph', unit: 'count' },
    ],
    reset() {
      generation++
    },
    async openRenderer() {
      springbone = (await import('./chains/springbone.ts')).springbone
    },
    build(engine) {
      const stats = measurements()
      let provider: ReturnType<typeof springbone>
      let seen = generation
      setSecondaryMotion(engine, {
        id: 'cloth',
        release(figure) {
          provider.release(figure)
        },
        step(...args) {
          stats.measure(() => provider.step(...args))
        },
      })
      engine.traits(clothCollider).systems({
        onPrepare: [
          group(
            'prepare cloth',
            [
              (view, renderer) => {
                provider ??= springbone(options.wind ?? (() => 0), stats.count)
                if (seen !== generation) {
                  provider.reset()
                  seen = generation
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

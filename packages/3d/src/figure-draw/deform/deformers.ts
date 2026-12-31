import { beginSecondary } from './secondary.ts'
import { physicalOwners } from '../../animation/solvers/physical-bone.ts'
import { hostOf, motionLevel, type Engine, type Renderer, type RenderType } from '@automataframework/core'
import type { DeformFrame, FigureDeformer } from './types.ts'
import type { Geometry } from '../../geometry/batches.ts'
import { attachment } from '../../geometry/attachment.ts'
import { posedRows, secondaryRows } from '../../draw/figure.ts'
import { figureCloth } from '../cloth/binding.ts'
import { flexion } from './flexion.ts'
import { morphTargets, morphs } from './morphs.ts'

type Registration = { deformer: FigureDeformer }
const registrations = attachment<Engine, Map<string, Registration>>()
export const renderOwners = attachment<Renderer, RenderType<'owner'>>()
const current = attachment<Renderer, { tick: number; effects: FigureDeformer[] }>()
export const frameFor = attachment<Float32Array, { frame: DeformFrame; nodes: FigureDeformer[] }>()

function checkNodes(effects: FigureDeformer[]) {
  const nodes = effects.filter((effect) => effect.node)
  if (nodes.length > 4)
    throw RangeError('At most four vertex deformers: ' + nodes.map((effect) => effect.id).join(', '))
  return nodes
}
/**
 * Registers a figure deformer for this engine and returns its removal function.
 * @param engine - Engine building the game.
 * @param deformer - Frame or vertex callbacks with a unique id.
 */
export function addFigureDeformer(engine: Engine, deformer: FigureDeformer): () => void {
  const effects = registrations.get(engine) ?? new Map<string, Registration>()
  const { id, order, stage } = deformer
  if (!id.trim() || id === 'flexion' || id === 'morphs' || effects.has(id))
    throw Error('Choose a unique figure deformer id: ' + id)
  if (!Number.isFinite(order) || (stage !== 'beforeSkin' && stage !== 'afterSkin'))
    throw Error('Invalid figure deformer ' + id)
  checkNodes([...Array.from(effects.values(), (entry) => entry.deformer), deformer])
  const registration = { deformer }
  effects.set(id, registration)
  registrations.set(engine, effects)
  return () => {
    if (effects.get(id) === registration) effects.delete(id)
  }
}
export function beginDeformation(
  engine: Engine,
  renderer: Renderer,
  tick: number,
  view?: import('@automataframework/core').SimulationView,
) {
  const owner = renderOwners.get(renderer)
  if (view && owner) physicalOwners.set(hostOf(view.state), owner)
  beginSecondary(engine, renderer, tick, view)
  current.set(renderer, {
    tick,
    effects: Array.from(registrations.get(engine)?.values() ?? [], (entry) => entry.deformer),
  })
}
function compare(a: FigureDeformer, b: FigureDeformer) {
  if (a.stage !== b.stage) return a.stage === 'beforeSkin' ? -1 : 1
  return a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}
export function deformFigure(
  renderer: Renderer,
  figure: string,
  parts: Geometry[],
  bones: Float32Array,
  weights?: Readonly<Record<string, number>>,
  enableFlexion?: boolean,
) {
  if (weights) checkWeights(figure, weights)
  const active = parts.filter((part) => !posedRows.get(part))
  if (!active.length) return
  const drawing = current.get(renderer)
  const targets = active.some((part) => morphTargets.get(part))
  const secondary = secondaryRows.get(bones)
  const deform = !!secondary || targets || !!drawing?.effects.length
  if (!deform && !enableFlexion) return
  const cloth =
    (enableFlexion ?? deform) &&
    active.map(figureCloth).find((binding) => binding?.particles.some((node) => node.kind === 'flexion'))
  if (!cloth && !deform) return
  const effects = drawing?.effects.slice() ?? []
  if (cloth) effects.push(flexion(cloth))
  if (targets) effects.push(morphs)
  effects.sort(compare)
  const nodes = checkNodes(effects)
  const frame: DeformFrame = {
    figure,
    tick: drawing?.tick ?? 0,
    lessMotion: !!motionLevel(renderer),
    bones,
    offsets: secondary?.slice() ?? new Float32Array(Math.max(512, (cloth ? cloth.particles.length : 0) * 4)),
    morphs: Object.assign(Object.create(null), weights),
  }
  let after: DeformFrame | undefined
  for (const effect of effects) {
    if (effect.stage === 'afterSkin') after ??= { ...frame, bones: bones.slice() }
    effect.update?.(after ?? frame)
  }
  checkWeights(figure, frame.morphs)
  frameFor.set(bones, { frame, nodes })
}

function checkWeights(figure: string, weights: Readonly<Record<string, number>>) {
  const live = Object.values(weights).filter((value) => value !== 0)
  if (live.length > 8 || live.some((value) => !Number.isFinite(value)))
    throw RangeError('Figure ' + figure + ' needs at most eight finite live morph weights.')
}

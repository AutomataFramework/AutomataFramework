import {
  animation3D,
  animationPlayback,
  motionLevel,
  type Engine,
  type Entity,
  type Renderer,
  type SimulationView,
  type Vector3D,
} from '@automataframework/core'
import type { BoneRows } from '../../geometry/rows.ts'
import type { SheetRows } from '../../geometry/sheet.ts'
import type { Rig } from '../../rig/rig.ts'
import { attachment } from '../../geometry/attachment.ts'
import { releaseCopies, liveColliders, posedColliders, poseCollider } from '../cloth/lattice.ts'
import { figureCloth, type FigureCloth, type JointCollider } from '../cloth/binding.ts'
import type { PreparedFigure } from '../overlays/overlays.ts'
import { secondaryRows, sheetRows } from '../../draw/figure.ts'

/** A collision surface in drawing space, or relative to a socket when attached. */
export type ClothCollider = (
  | { shape: 'ball'; radius: number; offset3D?: Vector3D }
  | { shape: 'capsule'; radius: number; offset3D?: Vector3D; tail3D: Vector3D }
  | { shape: 'plane'; offset3D?: Vector3D; normal3D: Vector3D }
) & { readonly hairOnly?: boolean }

/** One drawn copy. Spring parents index springs, and order maps bone rows to rig joints. */
export type SecondaryFigure = {
  readonly owner: number
  readonly rows?: readonly number[]
  readonly springs: readonly Extract<FigureCloth['particles'][number], { kind: 'spring' }>[]
  readonly rig: Rig
  readonly order: readonly number[]
  readonly chains: readonly {
    readonly joints: readonly string[]
    readonly stiffness: number
    readonly damping: number
    readonly gravity: number
    readonly weight?: number
  }[]
  /** Bind-pose capsules with joint indices remapped to bone rows. */
  readonly bodyColliders?: readonly JointCollider[]
  readonly colliders: readonly ClothCollider[]
  readonly lessMotion: boolean
}

/** Moves a drawn copy without modifying the simulation or its saved pose. */
export type SecondaryMotion = {
  readonly id: string
  /** Writes packed XYZ offsets relative to each spring's skinned rest point and may rotate drawn bone rows. */
  step(figure: SecondaryFigure, bones: BoneRows, tick: number, offsets: Float32Array, entity?: Entity): void
  storage?(figure: SecondaryFigure): SheetRows | undefined
  release(figure: SecondaryFigure): void
}

function createCopy(prepared: PreparedFigure, owner: number, rig: Rig) {
  const { particles = [], colliders = [], hairColliders = [] } = prepared.parts.map(figureCloth).find(Boolean) ?? {}
  const hair = hairColliders.flatMap((surface) => {
    const joint = prepared.order.indexOf(surface.joint)
    return joint < 0 ? [] : [{ ...surface, joint }]
  })
  const bodyColliders = liveColliders.get(prepared)
    ? []
    : colliders.flatMap((capsule) => {
        const joint = prepared.order.indexOf(capsule.joint)
        return joint < 0 ? [] : [{ ...capsule, joint }]
      })
  const rows: number[] = []
  const springs = particles.flatMap((node, index) => {
    if (node.kind !== 'spring') return []
    const parent = rows.indexOf(node.parent)
    rows.push(index)
    return [{ ...node, parent }]
  })
  const figure: SecondaryFigure = {
    owner,
    rows,
    rig,
    order: prepared.order,
    springs,
    bodyColliders,
    chains: [],
    colliders: [],
    lessMotion: false,
  }
  return {
    figure,
    rows,
    hair,
    packed: new Float32Array(rows.length * 3),
    offsets: new Float32Array(Math.max(512, particles.length * 4)),
    bones: new Float32Array(prepared.order.length * 12),
    frame: 0,
  }
}
type Copy = ReturnType<typeof createCopy>
type Provider = { motion: SecondaryMotion; copies: Map<PreparedFigure, Map<number, Copy>>; frame: number }
const providers = attachment<Engine, Provider>()
const current = attachment<Renderer, { provider: Provider; tick: number; view: SimulationView | undefined }>()

/**
 * Installs the engine's drawing provider, releasing existing copies. Pass null to remove it.
 * @param engine - Engine building the game.
 * @param motion - Provider for all drawn figures, or null.
 */
export function setSecondaryMotion(engine: Engine, motion: SecondaryMotion | null): void {
  const prior = providers.get(engine)
  if (prior?.motion === motion) return
  if (prior) for (const prepared of prior.copies.keys()) releaseCopies.get(prepared)?.()
  if (motion) providers.set(engine, { motion, copies: new Map(), frame: 0 })
  else providers.delete(engine)
}
export function beginSecondary(engine: Engine, renderer: Renderer, tick: number, view?: SimulationView) {
  const provider = providers.get(engine)
  if (!provider) return current.delete(renderer)
  for (const [prepared, copies] of provider.copies) {
    for (const [owner, copy] of copies)
      if (copy.frame !== provider.frame) {
        provider.motion.release(copy.figure)
        copies.delete(owner)
      }
    if (!copies.size) releaseCopies.get(prepared)?.()
  }
  provider.frame++
  current.set(renderer, { provider, tick, view })
}
function chains(view: SimulationView | undefined, entity?: Entity): SecondaryFigure['chains'] {
  const playback = entity?.get(animationPlayback)
  if (!view || playback?.kind !== 'animation3D') return []
  const animation = view.content(animation3D, playback.id)
  return (
    animation.modifiers?.flatMap((item) => {
      if (item.type !== 'springBone') return []
      const weight = typeof item.weight === 'string' ? Number(playback.values[item.weight]) : (item.weight ?? 1)
      return weight > 0
        ? [
            {
              joints: item.joints,
              stiffness: item.stiffness,
              damping: item.damping,
              gravity: item.gravity ?? 0,
              weight,
            },
          ]
        : []
    }) ?? []
  )
}
export function stepSecondary(
  renderer: Renderer,
  prepared: PreparedFigure,
  owner: number,
  bones: BoneRows,
  entity?: Entity,
  colliders: readonly ClothCollider[] = [],
) {
  const active = current.get(renderer)
  if (!active || !prepared.rig) return
  const { provider, tick, view } = active
  let copies = provider.copies.get(prepared)
  if (!copies) {
    const activeCopies = new Map<number, Copy>()
    copies = activeCopies
    provider.copies.set(prepared, copies)
    releaseCopies.set(prepared, () => {
      provider.copies.delete(prepared)
      releaseCopies.delete(prepared)
      for (const copy of activeCopies.values()) provider.motion.release(copy.figure)
    })
  }
  let copy = copies.get(owner)
  if (!copy) copies.set(owner, (copy = createCopy(prepared, owner, prepared.rig)))
  if (copy.frame !== provider.frame) {
    copy.frame = provider.frame
    const posed = posedColliders(prepared, bones)
    const contacts = copy.hair.map((surface) => ({ ...poseCollider(bones, surface), hairOnly: true }))
    Object.assign(copy.figure, {
      chains: chains(view, entity),
      colliders: colliders.concat(posed ?? [], contacts),
      lessMotion: !!motionLevel(renderer),
    })
    provider.motion.step(copy.figure, bones, tick, copy.packed.fill(0), entity)
    copy.bones.set(bones)
    copy.rows.forEach((row, index) => copy.offsets.set(copy.packed.subarray(index * 3, index * 3 + 3), row * 4))
  } else bones.set(copy.bones)
  secondaryRows.set(bones, copy.offsets)
  const sheet = provider.motion.storage?.(copy.figure)
  if (sheet) sheetRows.set(bones, sheet)
  else sheetRows.delete(bones)
}

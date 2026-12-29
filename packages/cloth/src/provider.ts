import type { BoneRows, SecondaryFigure, SecondaryMotion, Stage3D } from '@automataframework/3d'
import { clothSheet, type ClothSheet } from './components/sheet.ts'
import { springbone } from './chains/springbone.ts'
import { sheetNode } from './sheet/node.ts'
import { strands } from './strands/solver.ts'
import { velocity, type Wind } from './components/wind.ts'

function sameSheet(a: ClothSheet, b: ClothSheet) {
  return (
    a.panel === b.panel &&
    a.columns === b.columns &&
    a.rows === b.rows &&
    a.stiffness === b.stiffness &&
    a.damping === b.damping &&
    a.wind === b.wind &&
    a.pinned === b.pinned
  )
}

export function provider(stage: Stage3D | undefined, wind: Wind, record: (count: number) => void) {
  let sheets: ReturnType<typeof sheetNode> | undefined
  const chains = springbone(wind, record, true)
  const breeze = (tick: number) => velocity(wind(tick))
  let solvers = new WeakMap<SecondaryFigure, ReturnType<typeof strands>>()
  function move(figure: SecondaryFigure, bones: BoneRows, tick: number, offsets: Float32Array) {
    if (figure.chains.length) chains.step(figure, bones, tick, offsets)
    if (!figure.springs.length) return
    let solver = solvers.get(figure)
    if (!solver) {
      solver = strands(figure)
      solvers.set(figure, solver)
    }
    solver.step(bones, tick, offsets, breeze, quiet || figure.lessMotion, objects)
    record(solver.count)
  }
  let quiet = false
  let objects: SecondaryFigure['colliders'] = []
  function copy(figure: SecondaryFigure, sheet: ClothSheet) {
    sheets ??= sheetNode(stage)
    const key = { ...sheet }
    const panel = sheets.panel(figure, key)
    const springs = figure.springs.map((spring) =>
      spring.panel === sheet.panel ? { ...spring, pinned: true, parent: -1 } : spring,
    )
    return { panel, key, other: { ...figure, springs } }
  }
  let copies = new WeakMap<SecondaryFigure, ReturnType<typeof copy>>()
  function release(figure: SecondaryFigure) {
    const previous = copies.get(figure)
    if (previous) {
      chains.release(previous.other)
      solvers.delete(previous.other)
      copies.delete(figure)
      sheets?.release(figure)
    }
    chains.release(figure)
    solvers.delete(figure)
  }
  const step: SecondaryMotion['step'] = (figure, bones, tick, offsets, entity) => {
    const sheet = entity?.get(clothSheet)
    if (sheet && (quiet || figure.lessMotion)) {
      release(figure)
      offsets.fill(0)
      return
    }
    let current = copies.get(figure)
    if (!sheet) {
      if (current) release(figure)
      return move(figure, bones, tick, offsets)
    }
    if (!current || !sameSheet(current.key, sheet)) {
      release(figure)
      current = copy(figure, sheet)
      copies.set(figure, current)
    }
    const { other, panel } = current
    Object.assign(other, { chains: figure.chains, colliders: figure.colliders, lessMotion: figure.lessMotion })
    if (figure.chains.length || other.springs.some((spring) => !spring.pinned)) move(other, bones, tick, offsets)
    record(panel(bones, tick, offsets, wind, quiet || figure.lessMotion, objects))
  }
  return {
    step,
    release,
    storage: (figure: SecondaryFigure) => sheets?.storage(figure),
    reset() {
      copies = new WeakMap()
      chains.reset()
      solvers = new WeakMap()
      sheets?.reset()
    },
    prepare(colliders: SecondaryFigure['colliders'], enabled: boolean) {
      objects = colliders
      quiet = !enabled
      chains.prepare(colliders, enabled)
      sheets?.begin()
    },
  }
}

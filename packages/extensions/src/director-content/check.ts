import type {
  Extension,
  ListedFile,
  Path,
  Manifest,
  PlacedProblem,
  RulesFile,
  WorldStateFile,
} from '@automataframework/core'
import { values, hasId, parameter } from '../lib/check.ts'
import type { musicSchema } from './music.ts'
import { check as sequenceChecks } from '../sequence-content/check.ts'
import { check as talkChecks } from '../talk/check.ts'
import type { DirectorFile, MissionFile } from './schema.ts'

function* actions(path: Path, list?: readonly { type: string; name?: string; params?: unknown }[]) {
  for (const [index, action] of (list ?? []).entries())
    if (action.type === 'custom' && action.name)
      yield { path: [...path, index], action: { name: action.name, params: action.params } }
}
function* customActions(file: ListedFile) {
  if (file.kind === 'director') {
    const { phases, pacing } = file.value as DirectorFile
    for (const [index, phase] of phases.entries())
      for (const key of ['enter', 'leave'] as const) yield* actions(['phases', index, key], phase[key])
    for (const [index, band] of (pacing?.bands ?? []).entries())
      yield* actions(['pacing', 'bands', index, 'then'], band.then)
  }
  if (file.kind === 'mission')
    for (const [index, beat] of (file.value as MissionFile).beats.entries())
      yield* actions(['beats', index, 'then'], beat.then)
}

function requests(files: readonly ListedFile[]) {
  const asked = new Set<string>()
  function note(action: { name: string; params?: unknown }) {
    const phase = (action.params as { phase?: string } | undefined)?.phase
    if (action.name === 'phase' && phase) asked.add(phase)
  }
  for (const file of files) {
    if (file.kind === 'rules')
      for (const rule of (file.value as RulesFile).rules)
        for (const action of [...rule.then, ...(rule.else ?? [])]) if (action.type === 'custom') note(action)
    for (const { action } of customActions(file)) note(action)
    for (const { action } of talkChecks.customActions?.(file) ?? []) note(action)
    for (const { action } of sequenceChecks.customActions?.(file) ?? []) note(action)
  }
  return asked
}

function knownMusic(files: readonly ListedFile[], state: unknown) {
  return files.some((file) => file.kind === 'music' && hasId(file, 'states', state))
}
const chooseMusic = 'Choose a state in a music file.'

function scoreProblems(files: readonly ListedFile[], manifest: Manifest) {
  const problems: PlacedProblem[] = []
  const qualities = values<WorldStateFile>(files, 'worldState').flatMap((file) => file.qualities)
  const sounds = new Set(values<{ id: string }>(files, 'sound').map((file) => file.id))
  for (const asset of manifest.assets) if (asset.kind === 'sound') sounds.add(asset.id)
  const states = new Set<string>()
  for (const file of files) {
    function numeric(id: string, path: Path) {
      if (!qualities.some((row) => row.id === id && row.type === 'number'))
        problems.push({
          file: file.path,
          path,
          message: 'Unknown numeric quality "' + id + '".',
          fix: 'Choose a number in a worldState file.',
        })
    }
    if (file.kind === 'director') {
      const { phases, pacing } = file.value as DirectorFile
      if (pacing) numeric(pacing.quality, ['pacing', 'quality'])
      for (const [index, phase] of phases.entries())
        if (phase.music && !knownMusic(files, phase.music))
          problems.push({
            file: file.path,
            path: ['phases', index, 'music'],
            message: 'Unknown music state "' + phase.music + '".',
            fix: chooseMusic,
          })
    }
    if (file.kind !== 'music') continue
    const score = file.value as ReturnType<typeof musicSchema.parse>
    for (const [index, state] of score.states.entries()) {
      if (states.has(state.id))
        problems.push({
          file: file.path,
          path: ['states', index, 'id'],
          message: 'Duplicate music state "' + state.id + '".',
          fix: 'Give each music state a unique id across files.',
        })
      states.add(state.id)
      for (const [at, layer] of state.layers.entries()) {
        const path = ['states', index, 'layers', at]
        if (layer.quality) numeric(layer.quality, [...path, 'quality'])
        if (!sounds.has(layer.sound))
          problems.push({
            file: file.path,
            path: [...path, 'sound'],
            message: 'Unknown sound "' + layer.sound + '".',
            fix: 'Choose a listed sound file.',
          })
        if ((layer.from ?? 0) === (layer.to ?? 1))
          problems.push({
            file: file.path,
            path: [...path, 'to'],
            message: 'The layer range is empty.',
            fix: 'Use separate values for silence and full volume.',
          })
      }
    }
  }
  return problems
}

export const check: NonNullable<Extension['check']> = {
  customActions,
  *triggers(file) {
    if (file.kind === 'director') yield 'tick'
  },
  action(name, params, files) {
    if (name === 'music' && !knownMusic(files, params.state))
      return parameter('state', 'Unknown music state "' + params.state + '".', chooseMusic)
    if (name === 'phase' && !files.some((file) => file.kind === 'director' && hasId(file, 'phases', params.phase)))
      return parameter('phase', 'Unknown phase "' + params.phase + '".', 'Choose a phase in a director file.')
    return []
  },
  files(files, manifest) {
    const problems = scoreProblems(files, manifest)
    const sequences = values<{ id: string }>(files, 'sequence')
    for (const file of files)
      if (file.kind === 'mission')
        for (const [index, beat] of (file.value as MissionFile).beats.entries()) {
          if (beat.goal && !files.some((row) => row.kind === 'goals' && hasId(row, 'goals', beat.goal)))
            problems.push({
              file: file.path,
              path: ['beats', index, 'goal'],
              message: 'Unknown goal "' + beat.goal + '".',
              fix: 'Choose a goal in a goals file.',
            })
          if (beat.sequence && !sequences.some((row) => row.id === beat.sequence))
            problems.push({
              file: file.path,
              path: ['beats', index, 'sequence'],
              message: 'Unknown sequence "' + beat.sequence + '".',
              fix: 'Choose a listed sequence.',
            })
        }
    return problems
  },
  warnings(files, warn) {
    const asked = requests(files)
    for (const { phases, id } of values<DirectorFile>(files, 'director')) {
      const byId = new Map(phases.map((row) => [row.id, row]))
      const reached = new Set<string>()
      for (const [index, row] of phases.entries()) {
        if (index && !row.when && !asked.has(row.id)) continue
        for (
          let current: typeof row | undefined = row;
          current && !reached.has(current.id);
          current = current.parent ? byId.get(current.parent) : undefined
        )
          reached.add(current.id)
      }
      for (const phase of phases)
        if (!reached.has(phase.id))
          warn(
            'The phase "' +
              phase.id +
              '" in "' +
              id +
              '" is unreachable. Give it a condition or request it with "phase".',
          )
    }
  },
}

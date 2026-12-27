import type {
  AnimationFile2D,
  AnimationFile3D,
  EnginePlan,
  Problem,
  PropertyTrack,
  SkeletonModifier,
} from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'

type Clip = { id: string; propertyTracks?: readonly PropertyTrack[] }
type SceneObject = { id: string; prefab?: string; overrides?: Record<string, unknown> }
type Scene = { id: string; objects?: SceneObject[]; prefabs?: Record<string, Scene> }

function read(value: unknown, key: string): unknown {
  return value && (typeof value === 'object' || typeof value === 'function') && Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined
}

function objectField(files: readonly Loaded[], path: string, field: string) {
  const [first, ...children] = path.split('/')
  const scenes = files
    .filter((file) => file.kind === 'scene2D' || file.kind === 'scene3D')
    .map((file) => file.value as Scene)
  const prefabs = files.filter((file) => file.kind === 'prefab3D').map((file) => file.value as Scene)
  for (const scene of scenes) {
    let object = scene.objects?.find((item) => item.id === first)
    const overrides: unknown[] = []
    for (const [index, child] of children.entries()) {
      if (!object?.prefab) {
        object = undefined
        break
      }
      const id = object.prefab
      overrides.push(object.overrides?.[children.slice(index).join('/')])
      const prefab = scene.prefabs?.[id] ?? prefabs.find((item) => item.id === id)
      object = prefab?.objects?.find((item) => item.id === child)
    }
    if (object) {
      for (const source of [...overrides, object]) {
        const value = field.split('.').reduce(read, source)
        if (value !== undefined) return typeof value === 'number'
      }
      return false
    }
  }
}

function numeric(files: readonly Loaded[], plan: EnginePlan | undefined, target: PropertyTrack['target']) {
  if ('object' in target) return objectField(files, target.object, target.field)
  const trait = plan?.traits.get(target.trait)
  if (!trait) return
  const schema = read(trait, 'schema')
  const value = read(typeof schema === 'function' ? schema() : schema, target.field)
  return typeof (typeof value === 'function' ? value() : value) === 'number'
}

function notes(path: string, modifiers: readonly SkeletonModifier[], say: (message: string) => void) {
  const writers = new Map<string, string[]>()
  for (const item of modifiers) {
    if (item.type === 'springBone')
      say('Note: ' + path + ' ' + item.id + ' (springBone) Enable the cloth extension to move this modifier.')
    if (item.type === 'physicalBone' || item.type === 'retarget') {
      const milestone = item.type === 'physicalBone' ? 'M4B.7' : 'M4A.1t'
      say('Note: ' + path + ' ' + item.id + ' (' + item.type + ') moves no joints until ' + milestone + '.')
    }
    const joints =
      'joint' in item
        ? [item.joint]
        : 'joints' in item
          ? item.joints
          : item.type === 'twoBoneIK'
            ? [item.root, item.middle]
            : 'root' in item
              ? [item.root, item.tip]
              : []
    for (const joint of new Set(joints)) {
      const ids = writers.get(joint) ?? []
      ids.push(item.id)
      writers.set(joint, ids)
    }
  }
  for (const [joint, ids] of writers)
    if (ids.length > 1) say('Note: ' + path + ' writes ' + joint + ' in order: ' + ids.join(' then ') + '.')
}

export function animationProblems(
  files: readonly Loaded[],
  plan: EnginePlan | undefined,
  say: (message: string) => void,
) {
  const problems: Problem[] = []
  const targets = new Map<string, Set<string>>()
  for (const { kind, path, value } of files) {
    if (kind !== 'clip2D' && kind !== 'clip3D') continue
    const { id, propertyTracks } = value as Clip
    const fields = new Set<string>()
    for (const { target } of propertyTracks ?? []) {
      const name = 'trait' in target ? target.trait : target.object
      const key = name + '.' + target.field
      fields.add(('trait' in target ? 'trait ' : 'object ') + key)
      if (!plan && 'trait' in target) continue
      const valid = numeric(files, plan, target)
      if (!valid)
        problems.push({
          file: path,
          line: 1,
          message:
            valid === undefined ? 'Unknown property target "' + name + '".' : 'Field "' + key + '" is not a number.',
          fix: 'Choose a numeric field on a registered trait or scene object.',
        })
    }
    targets.set(`${kind}:${id}`, fields)
  }
  for (const { kind, path, value } of files) {
    if (kind !== 'animation2D' && kind !== 'animation3D') continue
    const animation = value as AnimationFile2D | AnimationFile3D
    const spaces = animation.kind === 'animation3D' ? animation.blendSpaces : undefined
    if (animation.kind === 'animation3D') notes(path, animation.modifiers ?? [], say)
    const clipKind = kind === 'animation2D' ? 'clip2D' : 'clip3D'
    const fieldsFor = (id: string) => targets.get(`${clipKind}:${id}`)
    const reported = new Set<string>()
    const earlier = new Set<string>()
    for (const layer of animation.layers) {
      const current = new Set<string>()
      for (const state of layer.states) {
        // States on one layer are exclusive. Points in a space can play together.
        const concurrent = new Set(earlier)
        const space = spaces?.find((item) => item.id === state.clip)
        for (const { clip } of space?.points ?? [state]) {
          for (const other of concurrent) {
            if (other === clip) continue
            for (const field of fieldsFor(clip) ?? []) {
              if (!fieldsFor(other)?.has(field)) continue
              const message = 'Clips "' + other + '" and "' + clip + '" can both write ' + field + ' on one tick.'
              if (reported.has(message)) continue
              reported.add(message)
              problems.push({ file: path, line: 1, message, fix: 'Give the field one clip at a time.' })
            }
          }
          concurrent.add(clip)
          current.add(clip)
        }
      }
      for (const clip of current) earlier.add(clip)
    }
  }
  return problems
}

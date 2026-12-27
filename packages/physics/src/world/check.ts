import type { ResolvedScene, Scene3D } from '@automataframework/3d/scene'
import type { Path, Problem, Vector3D } from '@automataframework/core'
import type { BodyDescription3D } from './shapes.ts'

type Object3D = ResolvedScene['objects'][number]
export function worldScale({ world }: Object3D) {
  const length = (i: number) => Math.sqrt(world[i]! ** 2 + world[i + 1]! ** 2 + world[i + 2]! ** 2)
  return { x: length(0), y: length(4), z: length(8) }
}
export function scaleProblem(shape: string, { x, y, z }: Vector3D) {
  if (shape === 'box' || shape === 'hull') return false
  return Math.max(x, y, z) - Math.min(x, y, z) > 1e-6 * Math.max(x, y, z)
}
export const scaleFix = 'Use the same scale on all three axes.'

/**
 * Checks scene physics against available layers and reports source locations.
 * @param scene - Authored scene.
 * @param resolved - Expanded scene objects.
 * @param layers - Known physics layers.
 * @param file - Source path for diagnostics.
 * @param lineOf - Maps a field path to a line number.
 */
export function physicsProblems(
  scene: Scene3D,
  resolved: ResolvedScene,
  layers: string[],
  file: string,
  lineOf: (path: Path) => number,
) {
  const problems: Problem[] = []
  for (const item of resolved.objects) {
    const [root, ...parts] = item.id.split('/')
    const index = scene.objects.findIndex((object) => object.id === root)
    let base: Path = ['objects', index]
    let source = scene.objects[index]!
    for (const name of parts) {
      const prefab = source.prefab!
      const list = scene.prefabs?.[prefab]?.objects
      if (!list) {
        base = base.concat('prefab')
        break
      }
      const at = list.findIndex((object) => object.id === name)
      base = ['prefabs', prefab, 'objects', at]
      source = list[at]!
    }
    const override = scene.objects[index]!.overrides?.[parts.join('/')]
    const field = (name: string): Path =>
      override && Object.hasOwn(override, name)
        ? ['objects', index, 'overrides', parts.join('/'), name]
        : [...base, name]
    function report(path: Path, message: string, fix: string) {
      problems.push({ file, line: lineOf(path), message: '"' + item.id + '" ' + message, fix })
    }
    function check(groups: { layer?: string | undefined; mask?: string[] | undefined }, path: Path) {
      function layer(name: string, key: Path) {
        if (!layers.includes(name))
          report([...path, ...key], 'uses unknown layer "' + name + '".', 'Add "' + name + '" to the physics layers.')
      }
      if (groups.layer) layer(groups.layer, ['layer'])
      groups.mask?.forEach((name, i) => layer(name, ['mask', i]))
    }
    const body = item.components?.body3D as BodyDescription3D | undefined
    const region = item.components?.region3D as Parameters<typeof check>[0] | undefined
    if (region) check(region, [...field('components'), 'region3D'])
    const scale = worldScale(item)
    if (item.region && scaleProblem(item.region.shape, scale))
      report(field('scale3D'), 'scales a sphere unevenly.', scaleFix)
    body?.shapes.forEach((shape, i) => {
      check(shape, [...field('components'), 'body3D', 'shapes', i])
      if (scaleProblem(shape.shape, scale)) report(field('scale3D'), 'scales a ' + shape.shape + ' unevenly.', scaleFix)
    })
  }
  return problems
}

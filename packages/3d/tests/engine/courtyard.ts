import type { LightField } from '../../src/light/field.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, vintage, modern, type LookControls, type LookOptions } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { room } from './painted-board.ts'

import type { RenderOwner } from '@automataframework/core/render'
import type { Appearance } from '../../src/look/adapter.ts'
export const width = 640,
  height = 360
const shot = { position3D: { x: 0, y: 2.5, z: 6 }, target3D: { x: 0, y: 1.72, z: 0 } }

export function picture(bytes: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  const sky = new Set<number>()
  for (let y = 0; y < 110; y++)
    for (let x = 180; x < 460; x++) {
      const offset = 4 * (y * width + x)
      sky.add(bytes[offset]! * 65536 + bytes[offset + 1]! * 256 + bytes[offset + 2]!)
    }
  const levels = new Set<number>()
  let sum = 0,
    alpha = 255
  for (let i = 0; i < bytes.length; i += 4) {
    const light = Math.round((bytes[i]! + bytes[i + 1]! + bytes[i + 2]!) / 3)
    levels.add(light)
    sum += light
    alpha = Math.min(alpha, bytes[i + 3]!)
  }
  return {
    skyColours: sky.size,
    png: canvas.toDataURL().split(',')[1]!,
    levels: levels.size,
    mean: sum / (width * height),
    alpha,
  }
}

export async function courtyard(
  owner: RenderOwner,
  files?: Appearance,
  scene = room('dusk-exterior', false),
  filters?: Parameters<typeof graphView>[3],
  lightField?: LightField,
  overrides?: LookOptions,
) {
  const { built, lamps } = scene
  built.surfaces.materials.glow!.emissiveStrength = 6
  const graph = graphView(owner, [], () => 0, filters)
  const options = { ...(lightField && { lightField }), lamps, time: () => 0, ...overrides }
  let studioControls: LookControls
  const grid = createLook(vintage, options),
    studio = createLook(modern, {
      ...options,
      ready: (controls) => {
        studioControls = controls
      },
    })
  const state = await definitionOf(grid)!.load(owner, graph.controls, built)
  await definitionOf(studio)!.load(owner, graph.controls, built)
  const selection = selectLook3D(
    [grid, studio],
    new Map([
      [grid, state],
      [studio, state],
    ]),
    'vintage',
    files,
    owner.gpu,
  )
  const problems: string[] = []
  owner.renderer.domElement.addEventListener('automata-device-lost', () => problems.push('device lost'))
  const device = (owner.renderer.backend as unknown as { device?: GPUDevice }).device
  device?.addEventListener('uncapturederror', (event) => problems.push(event.error.message))
  const readHalf = async (name: string) => {
    const bytes = await owner.read(owner.targets.get(name))
    return new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  }
  const allocated = new Set<string>()
  const { add, destroy, get } = owner.targets
  const storage = new Set<string>()
  const live = new Set<ReturnType<typeof get>>()
  owner.targets.get = (name) => {
    const target = get(name)
    if (!live.has(target)) {
      live.add(target)
      const release = target.destroy
      target.destroy = () => {
        release()
        live.delete(target)
      }
    }
    if (storage.has(name)) written.add(name)
    return target
  }
  owner.targets.add = (name, description) => {
    allocated.add(name)
    if (description.storage) storage.add(name)
    add(name, description)
  }
  owner.targets.destroy = () => {
    allocated.clear()
    storage.clear()
    destroy()
    if (live.size) problems.push(live.size + ' targets survived teardown')
  }
  const build = state.nodes
  let written = new Set<string>()
  state.nodes = (...args) => {
    const nodes = build(...args)
    written = new Set(nodes.flatMap((node) => node.writes))
    return nodes
  }
  const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
  const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
  return {
    graph,
    studioControls: studioControls!,
    selection,
    problems,
    readHalf,
    matrix,
    solid,
    shot,
    orphaned: () => [...allocated].filter((name) => !written.has(name)),
  }
}

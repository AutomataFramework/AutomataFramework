import { crtFilter, lcdFilter, paletteSnapFilter, type RenderOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { lookPresets, type LookSettings } from '../../src/look/appearance-settings.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { vintageHighPixel, createLook, vintage as vintagePreset, vintageLowPixel } from '../../src/look.ts'
import { manifest } from '../lib/blockout/game.ts'
import { slab3D } from './hall.ts'

export { switches } from '../features/look-engine/switches.ts'

function resources(owner: RenderOwner) {
  type Resource = { _listeners?: { dispose?: unknown[] } }
  type Draw = Record<'object' | 'material' | 'geometry' | 'lightsNode', Resource>
  const { _objects } = owner.renderer as unknown as { _objects: { _renderObjects: Set<Draw> } }
  const live = new Set<Resource>()
  for (const { object, material, geometry, lightsNode } of _objects['_renderObjects'])
    for (const item of [object, material, geometry, lightsNode]) live.add(item)
  const listeners = [...live].reduce((count, item) => count + (item['_listeners']?.dispose?.length ?? 0), 0)
  return { ...owner.bytes(), listeners }
}

function differences(first: Uint8Array, second: Uint8Array) {
  let changed = Math.abs(first.length - second.length)
  for (let index = 0; index < first.length; index++) if (first[index] !== second[index]) changed++
  return changed
}

function nearestPixels(native: Uint8Array, enlarged: Uint8Array, width: number, height: number) {
  let wrong = 0
  for (let y = 0; y < 510; y++)
    for (let x = 0; x < 850; x++) {
      const column = Math.floor(((x + 0.5) * width) / 850)
      const row = Math.floor(((y + 0.5) * height) / 510)
      for (let channel = 0; channel < 4; channel++)
        if (enlarged[4 * (850 * y + x) + channel] !== native[4 * (width * row + column) + channel]) wrong++
    }
  return wrong
}

function wholePixels(native: Uint8Array, enlarged: Uint8Array) {
  let wrong = 0
  for (let y = 0; y < 510; y++)
    for (let x = 0; x < 850; x++) {
      const column = Math.floor((x - 25) / 2)
      const row = Math.floor((y - 15) / 2)
      for (let channel = 0; channel < 3; channel++) {
        const expected =
          column < 0 || row < 0 || column >= 400 || row >= 240 ? 0 : native[4 * (400 * row + column) + channel]
        if (enlarged[4 * (850 * y + x) + channel] !== expected) wrong++
      }
    }
  return wrong
}

// CPU reference for an 800 by 480 nearest enlargement followed by linear sampling at 850 by 510.
function sharpPixels(native: Uint8Array, image: Uint8Array) {
  const channel = (x: number, y: number) => native[4 * (400 * Math.floor(y / 2) + Math.floor(x / 2))]!
  let wrong = 0
  for (let row = 1; row < 509; row += 3)
    for (let column = 1; column < 849; column += 3) {
      const x = ((column + 0.5) * 800) / 850 - 0.5
      const y = ((row + 0.5) * 480) / 510 - 0.5
      const left = Math.floor(x),
        top = Math.floor(y)
      const blend = (line: number) => channel(left, line) * (left + 1 - x) + channel(left + 1, line) * (x - left)
      const expected = blend(top) * (top + 1 - y) + blend(top + 1) * (y - top)
      if (Math.abs(image[4 * (850 * row + column)]! - expected) > 1) wrong++
    }
  return wrong
}

export const capture = (api: Api) =>
  withOwner(api, async (owner) => {
    const scene = { meshes: [slab3D(-1, -1, -1, 2, 2, 2, 'brick', 1)] }
    const brick = {
      width: 2,
      height: 2,
      bytes: new Uint8Array([232, 94, 62, 255, 34, 42, 64, 255, 34, 42, 64, 255, 232, 94, 62, 255]),
    }
    const look = createLook(vintagePreset, { textures: { brick }, time: () => 0 })
    const filters = [crtFilter, lcdFilter, await paletteSnapFilter.open!(manifest, async () => new Blob())]
    const graph = graphView(owner, [], () => 0, filters)
    const state = await definitionOf(look)!.load(owner, graph.controls, scene)
    await state.prepare!(
      scene,
      async () => {
        throw Error('Unexpected file')
      },
      manifest,
    )
    const selection = selectLook3D([look], new Map([[look, state]]), 'vintage')
    graph.sync(selection, 'medium')
    const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
    function draw(pan = 0) {
      const { width, height } = owner.renderer.domElement
      const shot = { position3D: { x: 2, y: 0.4, z: 4 }, target3D: { x: pan, y: 0, z: 0 } }
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
    }
    async function render(changes: Partial<LookSettings>) {
      selection.setLook3D(changes)
      draw()
      return graph.readScreen()
    }
    const read = (name: string) => owner.read(owner.targets.get(name))
    try {
      graph.controls.resize(850, 510)
      const grade = lookPresets.vintage.filters
      const low = await render(vintageLowPixel)
      const native = await read('screen')
      const lowSize = [owner.targets.width, owner.targets.height, low.length]
      const lowNearest = nearestPixels(native, await read('filter:pixel'), 400, 240)
      await render({
        filters: [...grade, { name: 'pixel', id: 'grid', on: true, settings: { fit: 'sharp', snap: true } }],
      })
      const sharp = sharpPixels(await read('screen'), await read('filter:grid'))
      const geometry = (snap: boolean, warp: number) =>
        render({
          filters: [...grade, { name: 'pixel', id: 'grid', on: true, settings: { fit: 'whole', snap, warp } }],
        })
      await geometry(true, 0)
      const whole = wholePixels(await read('screen'), await read('filter:grid'))
      await geometry(false, 0)
      const smooth = await read('screen')
      const snap = differences(native, smooth)
      await geometry(false, 1)
      const warp = differences(smooth, await read('screen'))
      const high = await render(vintageHighPixel)
      const highSize = [owner.targets.width, owner.targets.height, high.length]
      const highNearest = nearestPixels(await read('screen'), await read('filter:pixel'), 800, 480)
      const sharpHigh = await render({
        filters: [...grade, { name: 'pixel', id: 'grid', on: true, settings: { fit: 'sharp' } }],
      })
      let moved = 0,
        flicker = 0
      let previous = sharpHigh
      for (let step = 1; step <= 5; step++) {
        const angle = step * 0.003
        draw(angle)
        // oxlint-disable-next-line no-await-in-loop -- compare each pose with its settled frame
        const moving = await graph.readScreen()
        moved += differences(previous, moving)
        previous = moving
        draw(angle)
        // oxlint-disable-next-line no-await-in-loop
        flicker += differences(moving, await graph.readScreen())
      }
      selection.frame('medium', true)
      draw(0.015)
      const motion = differences(previous, await graph.readScreen())
      const { gridLines: _lines, ...withoutGrid } = lookPresets.vintage
      const defaults = selectLook3D([look], new Map([[look, state]]), withoutGrid)
      graph.sync(defaults, 'medium')
      draw()
      const defaultLines = owner.targets.height
      graph.sync(selection, 'medium')
      graph.controls.resize(160, 90)
      const disabled = { id: 'disabled', name: 'pixel', on: false, settings: { fit: 'whole', snap: true, warp: 1 } }
      const unchanged = []
      filters.push(...state.filters!)
      const palette = vintageLowPixel.filters![2]!
      const display = ['crt', 'lcd'].map((name) => ({ id: name, name, on: true, settings: {} }))
      for (const entries of [
        ...Object.values(lookPresets).map((item) => item.filters),
        [...grade, palette],
        ...display.map((item) => grade.concat(item)),
      ]) {
        // oxlint-disable-next-line no-await-in-loop -- the graph owns one set of targets
        const before = await render({ filters: entries })
        // Start both LCD captures with empty persistence history.
        graph.controls.close()
        // oxlint-disable-next-line no-await-in-loop
        const after = await render({ filters: [disabled, ...entries] })
        unchanged.push(differences(before, after))
      }
      const samples = []
      for (const [across, down] of [
        [640, 360],
        [768, 576],
        [1024, 640],
      ] as const)
        for (const [width, height] of [
          [across, down],
          [down, across],
        ] as const) {
          graph.controls.resize(width, height)
          for (const preset of [vintageLowPixel, vintageHighPixel]) {
            selection.setLook3D(preset)
            draw()
            draw()
            const before = resources(owner)
            for (let index = 1; index <= 3; index++) draw(index * 0.003)
            samples.push({
              width,
              height,
              lines: owner.targets.height,
              requested: preset.gridLines!,
              before,
              after: resources(owner),
            })
          }
        }
      return {
        api: owner.gpu.api,
        low: low.toBase64(),
        high: high.toBase64(),
        lowSize,
        highSize,
        lowNearest,
        highNearest,
        whole,
        sharp,
        snap,
        warp,
        moved,
        flicker,
        motion,
        defaultLines,
        unchanged,
        samples,
      }
    } finally {
      graph.controls.close()
    }
  })

import { vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { loadMaterials } from '../../../src/material-draw/library.ts'
import { afterSolid } from '../../../src/render-graph/scene.ts'
import { fadedObjects } from '../../../src/render-graph/fade.ts'
import { createSimulationHost } from '@automataframework/core'
import { unpackDepth, unpackOwner, type RenderOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox3D, drawSprite3D, drawScene3D, type Sprite3D } from '../../../src/index.ts'
import { compose3D, resolveScene3D, scene3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { scene } from '../shading/fixture.ts'
import { manifest } from '../../lib/blockout/game.ts'

const pigments = {
  paint: ['#ad2e5b'],
  mask: ['#ad2e5b', 'transparent'],
  atlas: ['#ad2e5b', '#17bb43'],
  left: ['#008080'],
  right: ['#ff8080'],
}
export async function paint(drawing: ReturnType<typeof drawing3D>) {
  await drawing.load({
    manifest: { ...manifest, assets: Object.keys(pigments).map((id) => ({ id, kind: 'image', path: id + '.png' })) },
    read: async (path) => {
      const row = pigments[path.split('.')[0] as keyof typeof pigments]
      const image = new OffscreenCanvas(row.length, 1)
      const brush = image.getContext('2d')!
      row.forEach((colour, x) => {
        brush.fillStyle = colour
        brush.fillRect(x, 0, 1, 1)
      })
      return image.convertToBlob()
    },
  })
}

async function sample(owner: RenderOwner, look: 'low' | 'vintage' | 'medium' | 'plain') {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const drawing = drawing3D(renderer, batchStore3D())
  await paint(drawing)
  const { graph, view, width } = scene(owner, look)
  let fade: ReturnType<typeof fadedObjects> | undefined
  const projection = compose3D({ x: 0, y: 0, z: 0.5 }, undefined, { x: 1, y: 1, z: -0.1 })
  const position3D = { x: 0, y: 0, z: 0.4 }
  function sprite(options: Partial<Sprite3D> = {}, id = 'paint') {
    drawSprite3D(renderer, id, { position3D, pixelsPerUnit: 1, owner: 513, ...options })
  }
  function wall() {
    drawBox3D(renderer, {
      owner: 42,
      position3D: { x: 0, y: 0, z: 0.1 },
      scale3D: { x: 2, y: 2, z: 0.1 },
      color: '#374388',
    })
  }
  const at = (x: number) => (width * width) / 2 + Math.floor(width * x)
  async function frame(show: () => void) {
    drawing.begin()
    show()
    owner.targets.forget()
    const current = { ...view, draws: drawing.list(projection, () => {}) }
    if (look === 'plain' && current.draws.faded.length)
      afterSolid.set(current, () => {
        fade ??= fadedObjects(owner)
        fade.draw(current.draws.faded)
      })
    graph.run(current)
    const screen = await owner.read(owner.targets.get('screen'))
    const ids = unpackOwner(await owner.read(owner.targets.get('owner')))
    const depth = unpackDepth(await owner.read(owner.targets.get('depth')))
    const pixel = (x: number) => Array.from(screen.slice(4 * (96 * 48 + x), 4 * (96 * 48 + x) + 3))
    return {
      pixel: pixel(48),
      sides: [pixel(40), pixel(56)],
      owners: [ids[at(0.33)], ids[at(0.67)]],
      depth: depth[at(0.5)],
      count: new Set(ids).size,
      draws: graph.trace().find((t) => t.node === 'forward')!.draws,
      shadow: graph.trace().find((t) => t.node.startsWith('shadow'))?.draws,
    }
  }
  const empty = await frame(wall)
  const behind = await frame(() => {
    wall()
    sprite({ shading: 'raw', position3D: { ...position3D, z: -0.1 } })
  })
  const front = await frame(() => {
    wall()
    sprite({ shading: 'raw', castsShadow: true })
  })
  const mask = await frame(() => {
    wall()
    sprite({ castsShadow: true }, 'mask')
  })
  const unlit = await frame(() => sprite())
  const bright = await frame(() => sprite({ shading: 'lit', normalMap: 'right' }))
  const dark = await frame(() => sprite({ shading: 'lit', normalMap: 'left' }))
  const blend = await frame(() => {
    wall()
    drawScene3D(
      renderer,
      resolveScene3D(
        scene3D({ kind: 'scene3D', format: 2, id: 'hall', sortingLayers: ['rear', 'front'], objects: [] }),
      ),
    )
    sprite({ cutout: 0, sortingLayer: 'front', order: 1, frame: 1, castsShadow: true }, 'atlas')
    sprite({ cutout: 0, sortingLayer: 'front', order: 0, castsShadow: true })
    sprite({ cutout: 0, order: 2 })
  })
  const layered = await frame(() => {
    wall()
    sprite({ cutout: 0, frame: 1 }, 'atlas')
    sprite({ cutout: 0, frame: 0, position3D: { ...position3D, z: 0.23 } }, 'atlas')
  })
  const glass = await frame(() => {
    sprite({ shading: 'raw', cutout: 0, frame: 1, alpha: 0.5, order: 1 }, 'atlas')
    sprite({ shading: 'raw', cutout: 0, frame: 0, order: 0 }, 'atlas')
  })
  const ink = await frame(() => sprite({ shader: 'wash', params: { tint: '#00ff00' }, shading: 'raw' }))
  const batch = await frame(() => {
    for (let index = 0; index < 100; index++)
      sprite(
        {
          position3D: { x: (index % 10) * 0.2 - 0.9, y: Math.floor(index / 10) * 0.2 - 0.9, z: 0.4 },
          frame: index % 2,
          owner: index + 1,
          pixelsPerUnit: 6,
        },
        'atlas',
      )
  })
  async function shade(castsShadow: boolean, flipX: boolean) {
    return frame(() => {
      sprite({ position3D: { x: 0, y: 0, z: 0.3 }, scale: 1.9, shading: 'lit', colour: '#774949' })
      sprite({ position3D: { x: 0.45, y: 0, z: 0.75 }, scale: 0.34, flipX, castsShadow, billboard: 'camera' }, 'mask')
    })
  }
  const shadowed = await shade(true, false)
  const reversed = await shade(true, true)
  const open = await shade(false, false)
  fade?.destroy()
  graph.destroy()
  return {
    look,
    empty,
    behind,
    front,
    mask,
    unlit,
    bright,
    dark,
    blend,
    layered,
    glass,
    ink,
    batch,
    shadowed,
    reversed,
    open,
  }
}
export async function pixels(api: Api) {
  return withOwner(api, async (owner) => {
    const file = {
      format: 1,
      kind: 'shader',
      use: 'material',
      id: 'wash',
      source: 'dye',
      fields: [{ id: 'tint', type: 'colour', label: 'Tint', start: '#ff0000' }],
    }
    await loadMaterials(
      owner,
      {
        manifest: { ...manifest, content: [{ id: 'wash', kind: 'shader', path: 'wash.json' }] },
        read: async () => new Blob([JSON.stringify(file)]),
      },
      [
        {
          name: 'dye',
          features: [],
          parameters: [],
          inputs: [{ name: 'tint', type: 'vec3' }],
          build: ({ input }) => ({ colour: vec4(input('tint') as Node<'vec3'>, 1) }),
        },
      ],
    )
    return [
      await sample(owner, 'vintage'),
      await sample(owner, 'low'),
      await sample(owner, 'medium'),
      await sample(owner, 'plain'),
    ]
  })
}

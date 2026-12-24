import { openRenderOwner, programGeometry, setInputs, type RenderOwner } from '@automataframework/core/render'
import { BoxGeometry, Mesh, MeshBasicNodeMaterial, Scene } from 'three/webgpu'
import { cameras, castRays, inside, layerThings } from '../../../core/tests/features/render/library-page.ts'
import { spriteCard2D, spriteState2D } from '../../src/shaders/sprite-card.ts'
import { white } from '../../src/renderer/pictures.ts'

const width = 320
const height = 180

function strips(owner: RenderOwner) {
  const things = layerThings().filter((_, index) => index !== 1)
  const geometry = programGeometry('sprite2D', {
    centre: things.flatMap(({ matrix, size }) => [
      matrix.elements[12],
      matrix.elements[13],
      matrix.elements[14] + size.z / 2,
    ]),
    axes: things.flatMap(({ size }) => [size.x / 2, 0, 0, size.y / 2]),
    region: things.flatMap(() => [0, 1]),
    tint: things.flatMap(({ colour }) => colour.map((value) => value / 255).concat(1)),
  })
  const { material } = owner.programs.program(
    spriteCard2D,
    {},
    { ...spriteState2D, depth: { test: true, write: false } },
  )
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

function pixelArt(owner: RenderOwner) {
  const picture = owner.texture('two texels', { width: 2, height: 1, format: 'rgba8unorm', use: ['read'] })
  picture.write(new Uint8Array([255, 0, 0, 255, 0, 0, 255, 255]))
  const geometry = programGeometry('sprite2D', {
    centre: [0, 0, 0],
    axes: [0.1, 0, 0, 0.1],
    region: [0, 1],
    tint: [1, 1, 1, 1],
  })
  const mesh = new Mesh(geometry, owner.programs.program(spriteCard2D, {}, spriteState2D).material)
  mesh.frustumCulled = false
  setInputs(mesh, { picture, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] })
  return mesh
}

/** A flat world already holds display values. Cards follow it and keep its depth attachment. */
export async function layers(api: 'webgpu' | 'webgl2') {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  const { renderer } = owner
  const colour = owner.texture('display', { width, height, format: 'rgba8unorm', use: ['target', 'copy'] })
  const depth = owner.texture('depth', { width, height, format: 'depth24plus', use: ['target'] })
  const things = layerThings()
  const box = things[1]!
  const world = new Mesh(new BoxGeometry(...box.size.toArray()), new MeshBasicNodeMaterial({ color: 0x46be5a }))
  world.applyMatrix4(box.matrix)
  const cards = strips(owner)
  const picture = white(owner).atlas
  const art = pixelArt(owner)
  try {
    const failures: Record<string, number> = {}
    for (const [view, camera] of Object.entries(cameras())) {
      const expected = castRays(things, camera)
      renderer.setRenderTarget(owner.target([colour], depth))
      renderer.autoClear = true
      renderer.render(new Scene().add(world), camera)
      renderer.autoClear = false
      const transform = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements
      setInputs(cards, { picture, transform })
      renderer.render(new Scene().add(cards), camera)
      const perspective = view === 'perspective'
      if (perspective) renderer.render(new Scene().add(art), camera)
      renderer.setRenderTarget(null)
      // oxlint-disable-next-line no-await-in-loop -- read the shared target before the next view clears it
      const bytes = await owner.read(colour)
      let wrong = 0
      for (let index = 0; index < expected.length; index++) {
        const x = index % width
        const y = Math.floor(index / width)
        const overlay = perspective && x >= 144 && x < 176 && y >= 81 && y < 99
        if (!overlay && !inside(expected, index)) continue
        const rgb = overlay
          ? x < 160
            ? [255, 0, 0]
            : [0, 0, 255]
          : (things[expected[index]! - 1]?.colour ?? [0, 0, 0])
        if (rgb.some((value, channel) => value !== bytes[index * 4 + channel])) wrong++
      }
      failures[view] = wrong
    }
    return { api: owner.gpu.api, failures }
  } finally {
    world.material.dispose()
    for (const mesh of [world, cards, art]) mesh.geometry.dispose()
    await owner.destroy()
  }
}

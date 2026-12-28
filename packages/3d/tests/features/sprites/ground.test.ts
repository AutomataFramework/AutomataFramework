import { expect, test } from 'bun:test'
import { stageCards2D, type Renderer, type StageCard2D, type StageImage2D } from '@automataframework/core'
import { commands3D } from '../../../src/draw/commands.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { stageView } from '../../../src/stage/cards/stage.ts'
import { spriteView } from '../../../src/render-graph/geometry/sprites.ts'
import { spriteBatch } from '../../../src/sprites/batch.ts'
import { figures3D as modernFigures } from '../../../src/modern/figures/splats.ts'
import { figures3D as vintageFigures } from '../../../src/vintage/figures/splats.ts'
import { vintageDefaults } from '../../../src/vintage/settings/settings.ts'
import { defaultSplatLod } from '../../../src/figure-draw/render/shared.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'

function card(picture: string, cutout: number, x: number): StageCard2D {
  const image: StageImage2D = { width: 1, height: 1, bytes: new Uint8Array(4) }
  if (picture === 'shadow') image.groundShadow = true
  if (picture === 'floor' || picture === 'shadow') image.target = {} as NonNullable<StageImage2D['target']>
  return {
    picture,
    image,
    layer: 0,
    position3D: { x, y: -1, z: 0 },
    rotation: 0,
    size: [1, 1],
    options: { cutout, order: 0, castsShadow: picture === 'tree' },
  }
}

for (const lighting of ['retro', 'physical'])
  test(lighting + ' keeps coplanar cutouts above a ground slot in stage order', () => {
    const cards = [card('floor', 0.5, 1), card('shadow', 0, 1), card('actor', 0.5, 3), card('tree', 0.5, 2)]
    const source = {
      read: () => ({
        front: 0,
        back: 0,
        area: { left: 0, top: 0, width: 2, height: 2 },
        cards,
        lights: [],
        background: '#000000',
      }),
    }
    const base = fixtureRenderer()
    const renderer = {
      ...base,
      plan: { moduleNames: ['2d'] },
      shared: (key: unknown) => (key === stageCards2D ? source : base.shared(commands3D)),
    } as unknown as Renderer
    const drawing = drawing3D(renderer, batchStore3D())
    const selection = { current: () => lighting, selected: () => ({ lighting }), state: () => undefined }
    const stage = stageView(renderer, selection as unknown as Parameters<typeof stageView>[1])
    const figure = lighting === 'retro' ? vintageFigures(vintageDefaults) : modernFigures({ splatLod: defaultSplatLod })
    function passes() {
      drawing.begin()
      const view = stage.prepare()!
      const draws = drawing.list(view.matrix, () => {})
      draws.faded.sort((a, b) => b.distance - a.distance)
      spriteView(draws, { ...view.shot, projection: view.projection })
      return [...draws.solid.draws, ...draws.faded.flatMap((group) => group.draws)].flatMap((batch) => {
        const command = figure(batch, draws, 96, 96)
        const sprites = spriteBatch.get(batch)!
        return sprites.items.map(({ picture, sprite }) => [
          picture,
          sprite.position3D.z,
          sprite.cutout,
          command.blend,
          sprites.castsShadow,
        ])
      })
    }
    expect(passes()).toEqual([
      ['floor', 0, 0.5, false, false],
      ['actor', 0, 0.5, false, false],
      ['tree', 0, 0.5, false, true],
      ['shadow', 0, 0, true, false],
      ['actor', 0, 0.5, true, false],
      ['tree', 0, 0.5, true, false],
    ])
    cards.splice(1, 1)
    expect(passes()).toEqual([
      ['floor', 0, 0.5, false, false],
      ['actor', 0, 0.5, false, false],
      ['tree', 0, 0.5, false, true],
    ])
  })

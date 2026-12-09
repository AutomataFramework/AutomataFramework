// C5: a game drawn only by the 2d draw system looks exactly like its twin that makes the same draw calls by hand.
import { expect, test } from '@playwright/test'
import { openTwoDPage } from '../../lib/browser-page.ts'

test('things drawn by the draw system match the hand-drawn twin, pixel for pixel', async ({ page }) => {
  await openTwoDPage(page, 200, 120)
  const result = await page.evaluate(async () => {
    const core = await import(`${'/vendor/core.js'}`)
    const draw = await import(`${'/src/features/draw/draw.ts'}`)
    const { renderer, sprites, shapes, text } = window.two
    // A picture of two cells, so a sprite can show its second one.
    const picture = document.createElement('canvas')
    picture.width = 16
    picture.height = 8
    const pen = picture.getContext('2d') as CanvasRenderingContext2D
    pen.fillStyle = '#ff0000'
    pen.fillRect(0, 0, 8, 8)
    pen.fillStyle = '#00ff00'
    pen.fillRect(8, 0, 8, 8)
    pen.fillStyle = '#0000ff'
    pen.fillRect(10, 2, 3, 3)
    sprites.addTexture('cells', picture)
    const { position2D } = core
    const game = {
      init(_start: unknown, world: { spawn(...traits: unknown[]): unknown }) {
        world.spawn(position2D({ x: 4, y: 6 }), draw.shape2D({ kind: 'rect', width: 50, height: 20, color: '#336699' }))
        world.spawn(position2D({ x: 120, y: 40 }), draw.shape2D({ kind: 'circle', radius: 18, color: '#ffcc00' }))
        world.spawn(position2D({ x: 30, y: 60 }), draw.sprite2D({ id: 'cells', scale: 3, frame: 1 }))
        world.spawn(position2D({ x: 70, y: 70 }), draw.sprite2D({ id: 'cells', scale: 2, flipX: true, alpha: 0.5 }))
        world.spawn(position2D({ x: 100, y: 90 }), draw.label2D({ text: 'Hi there', size: 14, color: '#ffffff' }))
        world.spawn(
          position2D({ x: 150, y: 10 }),
          draw.shape2D({ kind: 'rect', width: 30, height: 30, color: '#aa00aa' }),
          draw.label2D({ text: 'Box', size: 12, color: '#000000', align: 'center' }),
        )
        // A thing with no position is not drawn.
        world.spawn(draw.shape2D({ kind: 'rect', width: 200, height: 120, color: '#ffffff' }))
        return {}
      },
      update: (state: unknown) => state,
      systems: { draw: [draw.drawSet2D] },
    }
    const state = core.newState(game, { players: 1, seed: 1 })
    const canvas = document.querySelector('canvas') as HTMLCanvasElement
    const copy = document.createElement('canvas')
    copy.width = 200
    copy.height = 120
    const copier = copy.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
    const read = (): number[] => {
      copier.clearRect(0, 0, 200, 120)
      copier.drawImage(canvas, 0, 0)
      return Array.from(copier.getImageData(0, 0, 200, 120).data)
    }
    renderer.beginFrame()
    core.drawFrame(game, state)
    renderer.present()
    const bySystem = read()
    renderer.beginFrame()
    shapes.drawRect2D(4, 6, 50, 20, '#336699')
    shapes.drawCircle2D(120, 40, 18, '#ffcc00')
    sprites.drawSprite2D('cells', 30, 60, { scale: 3, rotation: 0, flipX: false, alpha: 1, frame: 1 })
    sprites.drawSprite2D('cells', 70, 70, { scale: 2, rotation: 0, flipX: true, alpha: 0.5 })
    text.drawText2D('Hi there', 100, 90, { size: 14, color: '#ffffff', align: 'left' })
    shapes.drawRect2D(150, 10, 30, 30, '#aa00aa')
    text.drawText2D('Box', 150, 10, { size: 12, color: '#000000', align: 'center' })
    renderer.present()
    const byHand = read()
    renderer.beginFrame()
    renderer.present()
    const empty = read()
    const differ = bySystem.filter((value, index) => value !== byHand[index]).length
    const drawn = bySystem.filter((value, index) => value !== empty[index]).length
    return { differ, drawn, length: bySystem.length }
  })
  expect(result.length).toBe(200 * 120 * 4)
  // The frame is not empty, so the match means something.
  expect(result.drawn).toBeGreaterThan(3000)
  expect(result.differ).toBe(0)
})

// Step 8, criterion 4: smooth drawing, read from the picture. A square that moves 40 px a tick is drawn half way
// between its last two places at a share of 0.5, to the pixel, and at its place at 1.
test('at share 0.5 a moving square is drawn half way between its last two places', async ({ page }) => {
  await openTwoDPage(page, 200, 120)
  const edges = await page.evaluate(async () => {
    const core = await import(`${'/vendor/core.js'}`)
    const draw = await import(`${'/src/features/draw/draw.ts'}`)
    const { renderer } = window.two
    const { position2D } = core
    type Thing = { get(trait: unknown): { x: number; y: number }; set(trait: unknown, value: unknown): void }
    const game = {
      init(_start: unknown, world: { spawn(...traits: unknown[]): unknown }) {
        world.spawn(
          position2D({ x: 20, y: 40 }),
          draw.shape2D({ kind: 'rect', width: 30, height: 30, color: '#ffffff' }),
        )
        return {}
      },
      update(state: { world: { query(trait: unknown): Thing[] } }) {
        for (const thing of state.world.query(position2D)) {
          const at = thing.get(position2D)
          thing.set(position2D, { x: at.x + 40, y: at.y })
        }
        return state
      },
      systems: { draw: [draw.drawSet2D] },
    }
    draw.noteDrawnPlaces2D()
    const begun = core.newState(game, { players: 1, seed: 1 })
    const state = core.step(game, begun, [{ down: [], sticks: {} }])
    const leftEdgeAt = (share: number): number | undefined => {
      renderer.beginFrame()
      core.drawFrame(game, state, share)
      renderer.present()
      return window.two.ink(50, 60)?.[0]
    }
    return { half: leftEdgeAt(0.5), whole: leftEdgeAt(1), none: leftEdgeAt(0) }
  })
  // From x 20 to x 60: half way is 40.
  expect(edges).toEqual({ half: 40, whole: 60, none: 20 })
})

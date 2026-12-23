// C5: a game drawn only by the 2d draw system looks exactly like its twin that makes the same draw calls by hand.
import { expect, test } from '@playwright/test'
import { openTwoDPage } from '../../lib/browser-page.ts'

test('things drawn by the draw system match the hand-drawn twin, pixel for pixel', async ({ page }) => {
  await openTwoDPage(page, 200, 120)
  const result = await page.evaluate(async () => {
    const core = await import(`${'/vendor/core.js'}`)
    const draw = await import(`${'/src/draw/draw.ts'}`)
    const { device, renderer, sprites, shapes, text } = window.two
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
    sprites.addTexture(device, 'cells', picture)
    const { position2D } = core
    const state = core.createSimulation(device.plan, window.two.content, { players: 1, seed: 1 })
    const world = state.entities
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
    core.drawFrame(state, device)
    const bySystem = read()
    const first = world.query(position2D)[0]
    device.beforeTick(state)
    first.set(position2D, { x: 44, y: 6 })
    core.step(state, [])
    core.drawFrame(state, device, 0, 0.5)
    const halfway = window.two.pixel(25, 8)
    const behind = window.two.pixel(5, 8)
    renderer.beginFrame(device)
    shapes.drawRect2D(device, 4, 6, 50, 20, '#336699')
    shapes.drawCircle2D(device, 120, 40, 18, '#ffcc00')
    sprites.drawSprite2D(device, 'cells', 30, 60, { scale: 3, rotation: 0, flipX: false, alpha: 1, frame: 1 })
    sprites.drawSprite2D(device, 'cells', 70, 70, { scale: 2, rotation: 0, flipX: true, alpha: 0.5 })
    text.drawText2D(device, 'Hi there', 100, 90, { size: 14, color: '#ffffff', align: 'left' })
    shapes.drawRect2D(device, 150, 10, 30, 30, '#aa00aa')
    text.drawText2D(device, 'Box', 150, 10, { size: 12, color: '#000000', align: 'center' })
    renderer.present(device)
    const byHand = read()
    renderer.beginFrame(device)
    renderer.present(device)
    const empty = read()
    const differ = bySystem.filter((value, index) => value !== byHand[index]).length
    const drawn = bySystem.filter((value, index) => value !== empty[index]).length
    return { differ, drawn, length: bySystem.length, halfway, behind }
  })
  expect(result.length).toBe(200 * 120 * 4)
  // The frame is not empty, so the match means something.
  expect(result.drawn).toBeGreaterThan(3000)
  expect(result.differ).toBe(0)
  expect(result.halfway).toEqual([51, 102, 153])
  expect(result.behind).toEqual([0, 0, 0])
})

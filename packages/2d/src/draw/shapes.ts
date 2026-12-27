import { type Renderer, length2D } from '@automataframework/core'
import { upload, type Picture } from '../renderer/pictures.ts'
import { type Drawn2D, placeOf } from '../renderer/position.ts'
import { paintOf } from '../renderer/color.ts'
import { nextSprite, started } from '../renderer/renderer.ts'

// A rectangle, a circle and a line are each a white picture, stretched and coloured, so they come from the same pool
// as the sprites and are drawn in the order they were called.
const circle = (renderer: Renderer): Picture => {
  const live = started(renderer)
  if (!live.disc) {
    const picture = Object.assign(document.createElement('canvas'), { width: 64, height: 64 })
    const g = picture.getContext('2d') as CanvasRenderingContext2D
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(32, 32, 32, 0, Math.PI * 2)
    g.fill()
    live.disc = upload(live.cards.owner, 'disc', picture, 'linear')
  }
  return live.disc
}

function shape(
  renderer: Renderer,
  texture: Picture,
  color: string,
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  rotation = 0,
  flash = 0,
): void {
  const paint = paintOf(color, started(renderer).palette)
  nextSprite(
    renderer,
    texture,
    centerX,
    centerY,
    width / texture.width,
    height / texture.height,
    rotation,
    flash ? 0xffffff : paint.tint,
    paint.alpha,
  )
}
/** Fill a rectangle starting at its top left corner.
 * @param renderer - Current frame renderer.
 * @param thing - Point or entity at the corner.
 * @param width - Width in game units.
 * @param height - Height in game units.
 * @param color - Fill colour.
 * @param x - Left edge for the numeric form.
 * @param y - Top edge for the numeric form.
 * @example `drawRect2D(renderer, player, 8, 12)` */
export function drawRect2D(renderer: Renderer, thing: Drawn2D, width: number, height: number, color?: string): void
export function drawRect2D(
  renderer: Renderer,
  x: number,
  y: number,
  width: number,
  height: number,
  color?: string,
): void
export function drawRect2D(
  renderer: Renderer,
  ...args: [Drawn2D, number, number, (string | undefined)?] | [number, number, number, number, (string | undefined)?]
): void {
  const { white, counter } = started(renderer)
  const [at, width, height, color = '#ffffff'] =
    typeof args[3] === 'number'
      ? ([
          { x: args[0] as number, y: args[1], rotation: 0, scale: 1, feel: undefined },
          args[2],
          args[3],
          args[4],
        ] as const)
      : ([placeOf(renderer, args[0] as Drawn2D), args[1], args[2], args[3]] as const)
  shape(
    renderer,
    white,
    color,
    at.x + (width * at.scale) / 2,
    at.y + (height * at.scale) / 2,
    width * at.scale * (1 + (at.feel?.squash ?? 0)),
    height * at.scale * (1 - (at.feel?.squash ?? 0)),
    at.rotation,
    at.feel?.flash,
  )
  counter.count('rect')
}
/** Fill a circle centred on a point or entity.
 * @param renderer - Current frame renderer.
 * @param thing - Centre in stage coordinates.
 * @param radius - Distance from centre to edge.
 * @param color - Fill colour.
 * @param x - Horizontal centre for the numeric form.
 * @param y - Vertical centre for the numeric form.
 * @example `drawCircle2D(renderer, coin, 6, 'gold')` */
export function drawCircle2D(renderer: Renderer, thing: Drawn2D, radius: number, color?: string): void
export function drawCircle2D(renderer: Renderer, x: number, y: number, radius: number, color?: string): void
export function drawCircle2D(
  renderer: Renderer,
  ...args: [Drawn2D, number, (string | undefined)?] | [number, number, number, (string | undefined)?]
): void {
  const [at, radius, color = '#ffffff'] =
    typeof args[2] === 'number'
      ? ([{ x: args[0] as number, y: args[1], scale: 1 }, args[2], args[3]] as const)
      : ([placeOf(renderer, args[0] as Drawn2D), args[1], args[2]] as const)
  shape(
    renderer,
    circle(renderer),
    color,
    at.x,
    at.y,
    radius * 2 * at.scale * (1 + (at.feel?.squash ?? 0)),
    radius * 2 * at.scale * (1 - (at.feel?.squash ?? 0)),
    0,
    at.feel?.flash,
  )
  started(renderer).counter.count('circle')
}
/** Join two pixel centres, including both endpoints.
 * @param renderer - Current frame renderer.
 * @param from - Starting point or entity.
 * @param to - Ending point or entity.
 * @param color - Stroke colour.
 * @param x1 - Start x coordinate.
 * @param y1 - Start y coordinate.
 * @param x2 - End x coordinate.
 * @param y2 - End y coordinate.
 * @example `drawLine2D(renderer, player, coin)` */
export function drawLine2D(renderer: Renderer, from: Drawn2D, to: Drawn2D, color?: string): void
export function drawLine2D(renderer: Renderer, x1: number, y1: number, x2: number, y2: number, color?: string): void
export function drawLine2D(
  renderer: Renderer,
  ...args: [Drawn2D, Drawn2D, (string | undefined)?] | [number, number, number, number, (string | undefined)?]
): void {
  const [from, to, color = '#ffffff'] =
    args.length === 4 || args.length === 5
      ? ([{ x: args[0], y: args[1] }, { x: args[2], y: args[3] }, args[4]] as const)
      : ([
          placeOf(renderer, args[0] as Drawn2D),
          placeOf(renderer, args[1] as Drawn2D),
          args[2] as string | undefined,
        ] as const)
  const dx = to.x - from.x
  const dy = to.y - from.y
  const { white, counter } = started(renderer)
  shape(
    renderer,
    white,
    color,
    (from.x + to.x) / 2 + 0.5,
    (from.y + to.y) / 2 + 0.5,
    length2D({ x: dx, y: dy }) + 1,
    1,
    Math.atan2(dy, dx),
  )
  counter.count('line')
}

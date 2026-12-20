import { paintLayer } from '../film-layer/paint.ts'

export function frameSize(width: number, height: number, scale: number, pixel: boolean, video: boolean) {
  let grown = pixel ? Math.max(1, Math.round(scale)) : 1
  while (grown > 1 && Math.max(width, height) * grown > 1920) grown--
  const size = (value: number) => {
    const rounded = Math.round(value * grown)
    return video ? rounded - (rounded % 2) : rounded
  }
  return { width: size(width), height: size(height), grown }
}

export function frameCopy(
  stage: { canvas: HTMLCanvasElement; background?(): string },
  gameOnly: boolean,
  video: boolean,
) {
  const source = stage.canvas
  const root = source.parentElement?.querySelector('.automata-shell .layer')
  const frame = gameOnly ? undefined : root?.getBoundingClientRect()
  const at = source.getBoundingClientRect?.()
  const scale = at?.width / source.width || 1
  const pixel = source.style?.imageRendering === 'pixelated'
  const size = frameSize(
    frame ? frame.width / scale : source.width,
    frame ? frame.height / scale : source.height,
    scale,
    pixel,
    video,
  )
  const canvas = source.ownerDocument.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  let density = size.grown / scale
  const pen = canvas.getContext('2d')!
  return {
    canvas,
    async fit(can: (width: number, height: number) => Promise<boolean>) {
      if (!frame || pixel) return
      // oxlint-disable-next-line no-await-in-loop -- probe each smaller encoder size in turn
      while (canvas.width >= 4 && canvas.height >= 4 && !(await can(canvas.width, canvas.height))) {
        density /= 2
        canvas.width = 2 * Math.floor(canvas.width / 4)
        canvas.height = 2 * Math.floor(canvas.height / 4)
      }
    },
    copy() {
      pen.imageSmoothingEnabled = !pixel
      if (!frame || !root) return pen.drawImage(source, 0, 0, source.width * size.grown, source.height * size.grown)
      const rect = source.getBoundingClientRect()
      pen.fillStyle = stage.background?.() ?? '#000'
      pen.fillRect(0, 0, canvas.width, canvas.height)
      pen.drawImage(
        source,
        (rect.x - frame.x) * density,
        (rect.y - frame.y) * density,
        rect.width * density,
        rect.height * density,
      )
      paintLayer(root, pen, frame, density, video)
    },
  }
}

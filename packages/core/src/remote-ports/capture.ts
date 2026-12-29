import type { Renderer } from '../engine/types.ts'
import { editorState } from '../editor/panes.ts'
import type { Stage } from '../view/stage.ts'
import type { RemoteAnswer } from './client.ts'

type Size = { width: number; height: number }
type Options = { pane?: string; size?: Size; format?: 'png' | 'raw'; marks?: boolean }
export async function capture(
  renderer: Renderer,
  stage: Stage,
  { pane, size, format = 'png', marks = false }: Options = {},
): Promise<RemoteAnswer> {
  const { image, layer, panes } = editorState(renderer)
  const source = pane ? image?.(pane) : stage.canvas
  if (!source) throw Error('Draw the requested pane first.')
  const { width, height } = size ?? source
  if (![width, height].every((n) => Number.isSafeInteger(n) && n > 0) || width * height > 16777216)
    throw RangeError('Invalid capture size.')
  const value = { width, height, format }
  if (!pane && !size && !marks && stage.capture) {
    const bytes =
      format === 'png'
        ? await (await stage.capture.picture()).arrayBuffer()
        : (await stage.capture.frame()).slice().buffer
    return { value, bytes: [bytes] }
  }
  const canvas = source.ownerDocument.createElement('canvas')
  Object.assign(canvas, { width, height })
  const context = canvas.getContext('2d')!
  if (!pane && stage.capture) {
    const bitmap = await createImageBitmap(await stage.capture.picture())
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
  } else context.drawImage(source, 0, 0, width, height)
  if (marks && layer?.isConnected) {
    const area = panes?.find((item) => item.id === pane)?.area
    const scale = globalThis.devicePixelRatio || 1
    if (area)
      context.drawImage(
        layer,
        area.left * scale,
        area.top * scale,
        area.width * scale,
        area.height * scale,
        0,
        0,
        width,
        height,
      )
    else context.drawImage(layer, 0, 0, width, height)
  }
  if (format === 'raw') return { value, bytes: [context.getImageData(0, 0, width, height).data.slice().buffer] }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((file) => (file ? resolve(file) : reject(Error('PNG capture failed.')))),
  )
  return { value, bytes: [await blob.arrayBuffer()] }
}

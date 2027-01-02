import type { FrameView } from '@automataframework/core'
import type { FilterAccess, GpuTexture, RenderOwner, ScreenFilter, filterStep } from '@automataframework/core/render'

export function filterTarget(
  { targets, renderer }: RenderOwner,
  name: string,
  { filter, historySource }: ScreenFilter,
  step: ReturnType<typeof filterStep>,
  size: { width: number; height: number },
  frame: () => number,
) {
  const snapshot = step.history && historySource === 'input' ? 'input:' + name : undefined
  targets.add(name, {
    size,
    format: 'rgba8unorm',
    ...(filter && { filter }),
    history: step.history && !snapshot,
    frame,
  })
  let inputSize: { width: number; height: number } | undefined
  return (image: GpuTexture, view: FrameView, access: FilterAccess) => {
    const { width, height, format, filter: sampling } = image.description
    const resized = inputSize?.width !== width || inputSize.height !== height
    if (!inputSize) {
      inputSize = { width, height }
      if (snapshot)
        targets.add(snapshot, { size: inputSize, format, ...(sampling && { filter: sampling }), history: true, frame })
    } else if (resized) Object.assign(inputSize, { width, height })
    const previous = step.history && !resized && !view.historyReset ? targets.previous(snapshot ?? name) : undefined
    if (snapshot) renderer.copyTextureToTexture(image.texture, targets.get(snapshot).texture)
    step.update(
      image,
      previous,
      {
        ...view,
        width: size.width,
        height: size.height,
        nativeWidth: targets.width,
        nativeHeight: targets.height,
        historyReset: resized || !!view.historyReset || (step.history && !previous),
      },
      access,
    )
  }
}

/** True when the renderer's name says it draws without a graphics card. A name the browser hides counts as a card. */
export function softwareDrawing(renderer: string | undefined): boolean {
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(renderer ?? '')
}

/** The graphics card's name as WebGL reports it, or undefined where the browser hides it or has no WebGL. */
export function rendererName(): string | undefined {
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    const name: unknown = gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : undefined
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return typeof name === 'string' ? name : undefined
  } catch {
    return undefined
  }
}

/** True when this device draws the game without a graphics card, so the game may run slowly. */
export const drawsWithoutGraphicsCard = (): boolean => softwareDrawing(rendererName())

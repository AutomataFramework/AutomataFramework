import type { Page } from '@playwright/test'

/**
 * Holds each animation frame until the GPU has finished the one before. A software renderer falls behind the page, so
 * frames pile up. Every tap and pixel read then waits for the whole queue, and so does the next test's browser context.
 */
export async function paceFrames(page: Page) {
  await page.addInitScript(() => {
    const fences = new Map<WebGL2RenderingContext, WebGLSync>()
    const fence = (graphics: WebGL2RenderingContext) => {
      const previous = fences.get(graphics)
      if (previous) graphics.deleteSync(previous)
      fences.set(graphics, graphics.fenceSync(graphics.SYNC_GPU_COMMANDS_COMPLETE, 0)!)
      graphics.flush()
    }
    const canvas = HTMLCanvasElement.prototype
    const { getContext } = canvas
    canvas.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof getContext>) {
      const context = getContext.apply(this, args)
      if (context instanceof WebGL2RenderingContext && !fences.has(context)) fence(context)
      return context
    } as typeof getContext
    let submissions = 0
    if (globalThis.GPUQueue) {
      const queue = GPUQueue.prototype
      const submit = queue.submit
      queue.submit = function (buffers) {
        submit.call(this, buffers)
        submissions++
        void this.onSubmittedWorkDone().finally(() => submissions--)
      }
    }
    const busy = () =>
      submissions > 0 ||
      [...fences].some(
        ([graphics, sync]) =>
          !graphics.isContextLost() && graphics.getSyncParameter(sync, graphics.SYNC_STATUS) !== graphics.SIGNALED,
      )

    const request = requestAnimationFrame.bind(globalThis)
    const callbacks = new Map<number, FrameRequestCallback>()
    let last = 0
    function frame(time: number) {
      if (busy()) {
        request(frame)
        return
      }
      const due = [...callbacks]
      for (const [id, callback] of due) {
        // An earlier callback in this frame can cancel a later one.
        if (!callbacks.delete(id)) continue
        try {
          callback(time)
        } catch (error) {
          reportError(error)
        }
      }
      for (const graphics of fences.keys()) fence(graphics)
      request(frame)
    }
    request(frame)
    globalThis.requestAnimationFrame = (callback) => {
      callbacks.set(++last, callback)
      return last
    }
    globalThis.cancelAnimationFrame = (id) => void callbacks.delete(id)
  })
}

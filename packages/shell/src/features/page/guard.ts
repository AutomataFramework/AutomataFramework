export type ErrorLike = { message?: unknown; error?: unknown; reason?: unknown; preventDefault?(): void }
type Target = { addEventListener(type: string, run: (event: ErrorLike) => void): void }

/** Errors the browser raises that break nothing: the ResizeObserver note, and an extension's script from another site. */
function harmless(event: ErrorLike): boolean {
  const message = typeof event.message === 'string' ? event.message : ''
  if (message.startsWith('ResizeObserver loop')) return true
  return message === 'Script error.' && !event.error
}

/**
 * Catches every error on the page, not only the game's own: an error anywhere, or a promise nobody caught, shows the
 * error screen (`show`). It shows once until `clear` (Try again or Main menu), so an error while that screen draws
 * cannot loop. Each one is still logged.
 */
export function guardPage(
  target: Target,
  show: (error: unknown) => void,
  log: (error: unknown) => void = (error) => console.error(error),
) {
  let showing = false
  const caught = (error: unknown, event: ErrorLike, safe = false): void => {
    log(error)
    if (safe || showing) return
    showing = true
    show(error)
  }
  target.addEventListener('error', (event) => caught(event.error ?? event.message, event, harmless(event)))
  target.addEventListener('unhandledrejection', (event) => caught(event.reason, event))
  return { clear: (): void => void (showing = false) }
}

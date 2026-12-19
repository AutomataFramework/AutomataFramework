// "Click to try": the game's first frame, dimmed, under one big button, until a person presses it. A game shown on a
// web page (an example) waits for this instead of playing by itself, and the press is the tap browsers ask for before
// a page may play sound.

import { inFrame } from '../page/gestures.ts'

const styles = `
.automata-press-to-start{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;
touch-action:pan-x pan-y;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;
justify-content:center;gap:16px;margin:0;padding:0;border:0;background:rgba(0,0,0,.6);color:#fff;cursor:pointer;
font:700 clamp(20px,4vmin,30px)/1.2 var(--automata-letters,'Noto Sans'),system-ui,-apple-system,"Segoe UI",sans-serif}
.automata-press-to-start .play{display:flex;align-items:center;justify-content:center;width:clamp(72px,18vmin,112px);
aspect-ratio:1;border-radius:50%;background:#ffd23f;color:#101820;box-shadow:0 6px 24px rgba(0,0,0,.5)}
.automata-press-to-start:hover .play{background:#ffe27a}
.automata-press-to-start .play svg{width:42%;height:42%;margin-left:8%;fill:currentColor}
.automata-press-to-start:focus-visible{outline:none}
.automata-press-to-start:focus-visible .play{outline:4px solid #fff;outline-offset:5px}
`

/** True while any button of any connected pad is held. */
const padHeld = (): boolean =>
  Array.from(globalThis.navigator?.getGamepads?.() ?? []).some((pad) => pad?.buttons.some((button) => button.pressed))

/**
 * Covers `box` with the button until it is pressed by a click, a tap, Enter, Space or any pad button. Its words say
 * "Tap" on a touch screen and "Click" elsewhere. The press goes no further, so the game never reads it as its own: a
 * pad's press counts once its button is let go.
 */
export function waitForPress(box: HTMLElement, word: (name: string) => string): Promise<void> {
  const touch = globalThis.matchMedia?.('(pointer: coarse)').matches === true
  const style = document.createElement('style')
  style.textContent = styles
  const cover = document.createElement('button')
  cover.type = 'button'
  cover.className = 'automata-press-to-start'
  cover.innerHTML =
    '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5v17L21 12z"/></svg></span><span class="words"></span>'
  const words = cover.querySelector('.words') as HTMLElement
  words.textContent = word(touch ? 'tapToTry' : 'clickToTry')
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'keyup'])
    cover.addEventListener(type, (event) => event.stopPropagation())
  box.append(style, cover)
  if (!inFrame()) cover.focus({ preventScroll: true })
  return new Promise((pressed) => {
    let done = false
    const finish = (): void => {
      if (done) return
      done = true
      cover.remove()
      style.remove()
      pressed()
    }
    cover.addEventListener('click', finish)
    let held = false
    const watchPads = (): void => {
      if (done) return
      const now = padHeld()
      if (held && !now) return finish()
      held = now
      requestAnimationFrame(watchPads)
    }
    requestAnimationFrame(watchPads)
  })
}

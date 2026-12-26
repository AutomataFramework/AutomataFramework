import { previewPage } from '@automataframework/core/browser'
import type { HostPort, Feedback } from '@automataframework/core'
import { rumblePad } from '../devices/pad.ts'
import { createFeelDisplay } from '../feedback/feel/feel.ts'
import type { createSettings, Settings } from '../settings/settings.ts'
import { screenCheck, type Parts } from './screens.ts'

type Setup = Parts & { settings: ReturnType<typeof createSettings>; pad(): Gamepad | undefined; platform: HostPort }
export function connectPreviews(parts: Setup) {
  const { host, settings, box } = parts
  const page = previewPage(host.hints.own)
  page.check = screenCheck(parts)
  const overlays = new Set<Partial<Settings>>()
  page.access = (value) => {
    const apply = () => settings.preview?.set(Object.assign({}, ...overlays))
    overlays.add(value)
    apply()
    return () => {
      overlays.delete(value)
      apply()
    }
  }
  page.feel = ({ trauma, kickPercent, kickDirection, flash, haptics }) => {
    const display = createFeelDisplay()
    const picture = host.picture()
    const light = box.querySelector('.automata-shell')!.appendChild(document.createElement('div'))
    light.className = 'hit-flash absolute inset-0 pointer-events-none'
    light.style.zIndex = '3'
    const items: Feedback[] = [
      { type: 'shake', strength: trauma },
      { type: 'kick', strength: kickPercent / 100, direction: kickDirection },
      { type: 'flash', strength: flash },
    ]
    const pad = parts.pad()
    if (haptics && settings.get('buzz')) {
      rumblePad(pad, [{ type: 'rumble', ...haptics, phone: false }], settings.all())
      if (haptics.phone && host.canBuzz) parts.platform.haptic(haptics)
    }
    const previous = picture.style.translate
    let frame = 0
    function stop() {
      cancelAnimationFrame(frame)
      if (light.isConnected) {
        light.remove()
        picture.style.translate = previous
      }
    }
    function draw() {
      const next = display.frame(
        performance.now(),
        host.hints.tick(),
        settings.all(),
        false,
        picture.clientWidth,
        host.hints.view().scale,
      )
      picture.style.translate = next.translate
      light.classList.toggle('hit-edge', !!settings.get('contrast'))
      light.style.border = next.band + 'px solid var(--bad)'
      light.style.opacity = String(next.flash)
      if (next.running) frame = requestAnimationFrame(draw)
      else stop()
    }
    display.add(items, performance.now())
    draw()
    return () => {
      stop()
      if (haptics && pad?.vibrationActuator) void pad.vibrationActuator.reset().catch(() => {})
      if (haptics?.phone && host.canBuzz) parts.platform.haptic({ strength: 0, milliseconds: 0 })
    }
  }
}

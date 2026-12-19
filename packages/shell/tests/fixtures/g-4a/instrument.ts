import type { Plugin } from 'vite'
import { resolve } from 'node:path'

// Test build only. Expose the real stage and loop here instead of adding a debug API to the shell.
export function instrument(): Plugin {
  const shown = JSON.stringify(resolve(import.meta.dirname, 'shown-frame.ts'))
  return {
    name: 'frame-experiment',
    enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/test-game/src/main.ts'))
        return `
        import {cue, hitFlash} from '@automataframework/core'
        ${code.replace(
          'useColours(()',
          `
          const original = game.update
          game.update = (state, inputs) => {
            if (state.tick === 89) {
              state.store.setKey('health', 40)
              signpost('bridge', 90)
              cue('starCaught', {side:'right'})
            }
            if (state.tick === 90) hitFlash(0.8)
            return original(state, inputs)
          }
          useColours(()`,
        )}`
      if (id.endsWith('/start/start.ts'))
        return `
        import {install} from ${shown}
        ${code.replace(
          'navigator.run()',
          `
          const loop = navigator.run()
          install({loop, viewer, box, drawnTick, own: setup.own, events: setup.events,
            word: key => words.word(key), access, refreshHud:navigator.refreshHud,
            tick: () => session.state().tick, canvas: stage.canvas,
            draw: () => stage.draw(game, session.state())})`,
        )}`
      if (id.endsWith('/navigate/navigate.ts'))
        return code.replace('hudValues,\n    notice,', 'hudValues, refreshHud,\n    notice,')
      if (id.endsWith('/access/access.ts'))
        return code
          .replace('    captions,', '    captions, show,')
          .replace('setTimeout(() => captions.set', ';(globalThis.filmClock?.wait ?? setTimeout)(() => captions.set')
      if (id.endsWith('/hud-bar/Temporary.svelte'))
        return code
          .replace('const timer = setTimeout(', 'const timer = (globalThis.filmClock?.wait ?? setTimeout)(')
          .replace('2000 - untrack(() => duration)', '2000')
          .replace('transition:fade={{ duration }}', 'transition:fade={{ duration: 0 }}')
      if (id.endsWith('/feel/Feel.svelte'))
        return code
          .replaceAll('performance.now()', '(globalThis.filmClock?.now() ?? performance.now())')
          .replace('const feel = createFeel()', 'let feel = createFeel(); let filming = false')
          .replace(
            'feel.add(items,',
            'if (!filming && globalThis.filmClock) {feel = createFeel(); filming = true}\n      feel.add(items,',
          )
          .replace('next.running ?', 'next.running && !globalThis.filmClock ?')
    },
  }
}

<script lang="ts">
  import { setContext } from 'svelte'
  import type { ReadableAtom as Readable } from 'nanostores'
  import type { Hud as HudFile } from '../formats/formats.ts'
  import Hud from '../hud/Hud.svelte'
  import { cssVars } from '../theme/css.ts'
  import { levelStyle } from '../settings/settings.ts'
  import type { PadCommand } from '../remap/pad.ts'
  import type { Host, View } from '../host/host.ts'
  import TouchControls from '../touch-controls/TouchControls.svelte'
  import FrameCounter from '../frame-counter/FrameCounter.svelte'
  import Captions from '../access/Captions.svelte'
  import Cutscene from '../cutscene/Cutscene.svelte'
  import type { Scene } from '../cutscene/cutscene.ts'
  import Screen from './Screen.svelte'
  import type { Screen as ScreenFile } from '../formats/formats.ts'

  let {
    host,
    view,
    hud,
    hudValues,
    asking,
    players,
    touchShown,
    stats,
    scene,
  }: {
    host: Host
    view: Readable<View>
    hud: HudFile | undefined
    hudValues: Readable<string[]>
    /** The built-in question: a screen made from the words of the question the flow asks. */
    asking: (word: string) => ScreenFile
    /** How many players play now. */
    players: Readable<number>
    /** True while the on-screen controls show in play: after a touch, and not after keys or a pad. */
    touchShown: Readable<boolean>
    stats: () => { fps: number; lowest: number }
    /** A 3D game's cutscene and objective, shown over play and over the pause menu. */
    scene: Readable<Scene>
  } = $props()
  // The host never changes for the life of the page, so reading it once is right.
  // svelte-ignore state_referenced_locally
  setContext('host', host)
  // svelte-ignore state_referenced_locally
  const vars = Object.entries(cssVars(host.look))
    .map(([name, value]) => `${name}:${value}`)
    .join(';')
  // svelte-ignore state_referenced_locally
  const { settings, capturing } = host
  const levels = $derived(levelStyle($settings))

  // The stage's width, for the sheet-or-card choice in the shapes.
  let width = $state(0)
  $effect(() => host.setStageWidth(width))

  let root: HTMLElement | undefined = $state()
  const focusable = (): HTMLElement[] =>
    root
      ? [
          ...root.querySelectorAll<HTMLElement>(
            '.view button:not([disabled]), .view input, .view [role=button][tabindex], .touch.editing button',
          ),
        ]
      : []
  const focus = (part: HTMLElement | undefined): void =>
    part?.focus({ preventScroll: false, focusVisible: true } as FocusOptions)

  /** Moves the focus one part along the screen, round from the end to the start. */
  function moveFocus(step: 1 | -1): void {
    const all = focusable()
    if (all.length === 0) return
    const now = all.indexOf(document.activeElement as HTMLElement)
    focus(all[now < 0 ? (step > 0 ? 0 : all.length - 1) : (now + step + all.length) % all.length])
  }
  const onSplash = (): boolean => $view.kind === 'screen' && $view.screen.layout === 'splash'

  function keydown(event: KeyboardEvent): void {
    host.noteKeyboard()
    // While an action waits for its new key, the next key is its key; Escape leaves it as it was.
    if ($capturing !== null && $view.kind !== 'play') return
    host.settleFocus()
    // On the splash any key skips it, wherever the focus is.
    if (onSplash()) {
      if (event.key !== 'Tab') host.send('skip')
      return
    }
    if (event.key === 'Escape') {
      host.send($view.kind === 'play' ? 'pause' : 'back')
      return
    }
    if ($view.kind === 'play' || !event.key.startsWith('Arrow')) return
    const target = event.target as HTMLElement
    const onRange = target instanceof HTMLInputElement && target.type === 'range'
    // A slider keeps left and right for its value; every other arrow moves focus along the list.
    if (onRange && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return
    event.preventDefault()
    moveFocus(event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1)
  }

  /** A pad press on a screen: the d-pad moves the focus, A presses, B goes back, Start pauses or goes on. */
  export function padPress(command: PadCommand): void {
    host.noteKeyboard()
    host.settleFocus()
    if ($view.kind === 'play') {
      if (command === 'start') host.send('pause')
      return
    }
    if (onSplash()) return host.send('skip')
    if (command === 'back') return host.send('back')
    if (command === 'start') return host.send('resume')
    const active = document.activeElement
    const range = active instanceof HTMLInputElement && active.type === 'range' ? active : undefined
    if (range && (command === 'left' || command === 'right')) {
      if (command === 'left') range.stepDown()
      else range.stepUp()
      range.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    if (command === 'press') {
      if (focusable().includes(active as HTMLElement)) (active as HTMLElement).click()
      else moveFocus(1)
      return
    }
    moveFocus(command === 'up' || command === 'left' ? -1 : 1)
  }
  const editing = $derived(
    $view.kind === 'screen' && $view.screen.items.some((item) => item.type === 'list' && item.from === 'touch'),
  )
</script>

<svelte:window onkeydown={keydown} onpointerdown={() => host.noteKeyboard(false)} />

<div class="automata-shell {levels.classes}" style="{vars};{levels.vars}" bind:this={root} bind:clientWidth={width}>
  <div class="layer absolute inset-0 font-main text-words">
    {#if $view.kind === 'play'}
      {#if hud}<Hud {hud} values={hudValues} players={$players} />{/if}
      <!-- A cutscene reads only Skip, so the touch controls step aside for its Skip button and captions. -->
      {#if $touchShown && !$scene.playing}<TouchControls />{/if}
      <Cutscene {scene} />
    {:else if $view.kind === 'screen' || $view.kind === 'ask'}
      {@const screen = $view.kind === 'screen' ? $view.screen : asking($view.word)}
      {#if editing}<TouchControls editing />{/if}
      <div
        class="view absolute inset-0 flex items-end justify-center pointer-events-auto"
        class:splashing={screen.layout === 'splash'}
        class:panel={screen.layout === 'panel'}
      >
        {#if screen.layout !== 'splash' && screen.layout !== 'panel'}<div class="scrim absolute inset-0"></div>{/if}
        {#key $view.kind === 'screen' ? screen.id : $view.word}
          <Screen {screen} />
        {/key}
        {#if screen.items.some((item) => item.type === 'button' && item.does === 'resume')}<Cutscene
            {scene}
            paused
          />{/if}
      </div>
    {/if}
    {#if $settings.frameCounter}<FrameCounter {stats} />{/if}
    <Captions captions={host.access.captions} />
  </div>
</div>

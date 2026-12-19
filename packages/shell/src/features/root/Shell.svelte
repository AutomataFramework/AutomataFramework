<script lang="ts">
  import { setContext } from 'svelte'
  import type { ReadableAtom as Readable } from 'nanostores'
  import type { Hud as HudFile } from '../formats/formats.ts'
  import Hud from '../hud/Hud.svelte'
  import { signalVars } from '../signal-colours/signals.ts'
  import { cssVars } from '../theme/css.ts'
  import { showPlayers } from '../theme/default.ts'
  import { enter, moves } from '../theme/moves.ts'
  import { levelStyle } from '../settings/settings.ts'
  import type { PadCommand } from '../remap/pad.ts'
  import { createRepeater } from '../remap/repeat.ts'
  import type { Host, View } from '../host/host.ts'
  import TouchControls from '../touch-controls/TouchControls.svelte'
  import ActionHints from '../action-hints/ActionHints.svelte'
  import PlayOverlays from '../play-overlays/PlayOverlays.svelte'
  import Dialog from '../parts/Dialog.svelte'
  import { gridMove } from '../lobby/grid.ts'
  import Popups from '../parts/Popups.svelte'
  import type { Dialog as DialogFile } from '../parts/parts.ts'
  import SavingSign from '../saves-screen/SavingSign.svelte'
  import Screen from '../screens/Screen.svelte'
  import ReplayBar from '../replay/ReplayBar.svelte'
  import SaveButtons from '../film/SaveButtons.svelte'
  import SavingBar from '../film/SavingBar.svelte'
  import { keyCommand, padCommand } from '../replay/commands.ts'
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
  } = $props()
  // The host never changes for the life of the page, so reading it once is right.
  // svelte-ignore state_referenced_locally
  setContext('host', host)
  // svelte-ignore state_referenced_locally
  const { settings, capturing, t } = host
  // The look's colours follow the palette at once (a palette is a Decorator over the theme), the game's players too.
  const look = $derived(host.lookAt($settings.palette))
  $effect(() => showPlayers(look))
  const vars = $derived(
    Object.entries({ ...cssVars(look), ...signalVars(look, $settings.palette, $settings.contrast) })
      .map(([name, value]) => `${name}:${value}`)
      .join(';'),
  )
  // svelte-ignore state_referenced_locally
  const { dialog } = host.parts
  // svelte-ignore state_referenced_locally
  const { asking: sideways } = host.sideways
  // svelte-ignore state_referenced_locally
  const { saving: filming } = host.film
  const turnIt: DialogFile = {
    title: 'turnSideways',
    body: 'turnSidewaysBody',
    buttons: [{ id: 'upright', label: 'playUpright', main: true }],
    safe: 'upright',
  }
  /** What waits for an answer over everything: a dialog, else the turn-sideways prompt. */
  const modal = $derived($dialog ?? ($sideways ? turnIt : null))
  const answerModal = (id: string): void => ($dialog ? host.parts.answer(id) : host.sideways.playUpright())
  const escapeModal = (): void => ($dialog ? host.parts.escape() : host.sideways.playUpright())
  /** Moves the focus along a dialog's buttons, round from the end to the start; it never leaves the dialog. */
  function moveInModal(step: 1 | -1): void {
    const all = [...(root?.querySelectorAll<HTMLElement>('.modal button') ?? [])]
    if (all.length === 0) return
    const now = all.indexOf(document.activeElement as HTMLElement)
    focus(all[now < 0 ? 0 : (now + step + all.length) % all.length])
  }
  const levels = $derived(levelStyle({ ...$settings, readableFont: $settings.readableFont && host.readableFont }))

  // The stage's width, for the sheet-or-card choice in the shapes.
  let width = $state(0)
  $effect(() => host.setStageWidth(width))

  let root: HTMLElement | undefined = $state()
  // A pop-up's buttons come last, so the d-pad and the arrows reach "Get it now" and its close button too.
  const focusable = (): HTMLElement[] =>
    root
      ? [
          ...root.querySelectorAll<HTMLElement>(
            '.view button:not([disabled]), .view input, .view [role=button][tabindex], .touch.editing button, .popups button',
          ),
        ]
      : []
  /** Moves the focus for the player, so the part it lands on ticks. */
  function focus(part: HTMLElement | undefined): void {
    if (!part) return
    host.access.navigated(() => part.focus({ preventScroll: false, focusVisible: true } as FocusOptions))
  }

  /** Moves the focus one part along the screen, round from the end to the start. */
  function moveFocus(step: 1 | -1, vertical = false): void {
    const all = focusable()
    if (all.length === 0) return
    const now = all.indexOf(document.activeElement as HTMLElement)
    focus(gridMove(all, now, step, vertical))
  }
  /** In a menu of two buttons to a row, Left and Right move only to the button beside, on the same row. */
  function alongRow(step: 1 | -1): boolean {
    const now = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const list = now?.closest('.items.pairs')
    if (!now || !list) return false
    const top = now.getBoundingClientRect().top
    const beside = [...list.querySelectorAll<HTMLElement>(':scope > button')].filter(
      (one) => Math.abs(one.getBoundingClientRect().top - top) < 2,
    )
    focus(beside[beside.indexOf(now) + step])
    return true
  }
  const onSplash = (): boolean => $view.kind === 'screen' && $view.screen.layout === 'splash'

  /** A slider keeps left and right for its value; every other arrow moves focus along the list. */
  const slides = (part: Element | null, key: string): boolean =>
    part instanceof HTMLInputElement && part.type === 'range' && (key === 'ArrowLeft' || key === 'ArrowRight')
  /** Moves the focus for one arrow, in a dialog or along the screen; false when the arrow is not the shell's now. */
  function arrow(key: string): boolean {
    if (modal) {
      moveInModal(key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1)
      return true
    }
    // In play the arrows are the game's; while an action waits for its new key, the arrow is that key.
    if ($view.kind === 'play' || $capturing !== null || onSplash() || slides(document.activeElement, key)) return false
    if ((key === 'ArrowLeft' || key === 'ArrowRight') && alongRow(key === 'ArrowLeft' ? -1 : 1)) return true
    moveFocus(key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1, key === 'ArrowUp' || key === 'ArrowDown')
    return true
  }

  // A held arrow repeats on the shell's own beat, the same as a held d-pad (`createRepeater`), not the computer's.
  const heldArrows = createRepeater<string>()
  let beat = 0
  function arrowBeat(): void {
    beat = 0
    for (const key of heldArrows.due(performance.now())) if (!arrow(key)) heldArrows.release(key)
    if (heldArrows.holding()) beat = requestAnimationFrame(arrowBeat)
  }
  // An arrow pressed with Command, Control or Option never repeats: a Mac sends no key up for it while Command is down.
  function holdArrow({ key, metaKey, ctrlKey, altKey }: KeyboardEvent): void {
    if (metaKey || ctrlKey || altKey) return
    heldArrows.press(key, performance.now())
    if (beat === 0) beat = requestAnimationFrame(arrowBeat)
  }
  const letGo = (event: Event): void =>
    event instanceof KeyboardEvent && event.key !== 'Meta' ? heldArrows.release(event.key) : heldArrows.releaseAll()
  // An arrow held into a new screen waits the whole delay again there, the same as the pad.
  $effect(() => view.listen(() => heldArrows.restart(performance.now())))

  /** What has the focus, for the strip's hint: a drop-down's heading (`data-fold`), a slider, or anything else. */
  function noteFocus(): void {
    const part = document.activeElement
    const fold = part?.getAttribute('data-fold')
    const kind = fold === 'open' || fold === 'closed' ? fold : slides(part, 'ArrowLeft') ? 'slider' : 'other'
    if (host.focusKind.get() !== kind) host.focusKind.set(kind)
  }
  $effect(() => view.listen(() => requestAnimationFrame(noteFocus)))
  /** In a replay the keys and the pad call the replay's commands; Tab and Enter still reach the bar's buttons. While a
   * video is made, Escape and B only stop it. */
  function replayCommand(command: ReturnType<typeof padCommand>, event?: Event): void {
    if (!command) return
    event?.preventDefault()
    if (host.film.saving.get()) return void (command === 'close' && host.film.stop())
    if (command === 'save-video' || command === 'save-picture')
      return void host.film[command === 'save-video' ? 'saveVideo' : 'savePicture']()
    host.replay.command(command)
  }

  function keydown(event: KeyboardEvent): void {
    host.noteKeyboard()
    requestAnimationFrame(noteFocus)
    if ($view.kind === 'replay' && !modal) return replayCommand(keyCommand(event.key), event)
    // The computer's own repeat still steps a slider's value; everywhere else the shell's beat repeats the arrow.
    if (event.repeat && event.key.startsWith('Arrow') && $view.kind !== 'play')
      return void (slides(event.target as Element, event.key) || event.preventDefault())
    if (modal) {
      if (event.key === 'Escape') escapeModal()
      else if (event.key === 'Tab') {
        event.preventDefault()
        moveInModal(event.shiftKey ? -1 : 1)
      } else if (event.key.startsWith('Arrow')) {
        event.preventDefault()
        arrow(event.key)
        holdArrow(event)
      }
      return
    }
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
    // Tab moves the focus itself, after this: the part it lands on ticks.
    if (event.key === 'Tab' && $view.kind !== 'play') host.access.navigated()
    if ($view.kind === 'play' || !event.key.startsWith('Arrow')) return
    if (!arrow(event.key)) return
    event.preventDefault()
    holdArrow(event)
  }

  /** A pad press on a screen: the d-pad moves the focus, A presses, B goes back, Start pauses or goes on. */
  export function padPress(command: PadCommand): void {
    host.noteKeyboard()
    requestAnimationFrame(noteFocus)
    if ($view.kind === 'replay' && !modal) return replayCommand(padCommand(command))
    if (['slower', 'faster', 'video', 'picture'].includes(command)) return
    if (modal) {
      if (command === 'back') return escapeModal()
      if (command === 'press') {
        const active = document.activeElement as HTMLElement | null
        if (active?.closest('.modal')) active.click()
        else moveInModal(1)
        return
      }
      if (command !== 'start') moveInModal(command === 'up' || command === 'left' ? -1 : 1)
      return
    }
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
      if (root?.querySelector('.credits-roll')) return
      if (focusable().includes(active as HTMLElement)) (active as HTMLElement).click()
      else moveFocus(1)
      return
    }
    if ((command === 'left' || command === 'right') && alongRow(command === 'left' ? -1 : 1)) return
    moveFocus(command === 'up' || command === 'left' ? -1 : 1, command === 'up' || command === 'down')
  }
  /** One step back, as Escape takes it: a dialog closed, a waiting action left as it was, play paused, a screen back. */
  export function goBack(): void {
    if (modal) return escapeModal()
    if ($capturing !== null) {
      host.capture(null)
      return host.reportControls({ word: 'leftAsItWas' })
    }
    if ($view.kind === 'replay') return replayCommand('close')
    host.send($view.kind === 'play' ? 'pause' : 'back')
  }
  /** The right stick on a screen: scrolls its list of parts, if the list is longer than its card. */
  export function padScroll(pixels: number): void {
    if (modal || $view.kind !== 'screen') return
    root?.querySelector<HTMLElement>('.view .items')?.scrollBy({ top: pixels, behavior: 'instant' })
  }
  const editing = $derived(
    $view.kind === 'screen' && $view.screen.items.some((item) => item.type === 'list' && item.from === 'touch'),
  )
</script>

<svelte:window
  onkeydown={keydown}
  onkeyup={letGo}
  onblur={letGo}
  onpointerdown={() => host.noteKeyboard(false)}
  onpointerup={() => requestAnimationFrame(noteFocus)}
/>

<div
  class="automata-shell {levels.classes} [&:not(:lang(ja),:lang(zh))]:[word-break:keep-all]"
  style="{vars};{levels.vars}"
  bind:this={root}
  bind:clientWidth={width}
  use:moves
  onfocusin={noteFocus}
>
  <div
    class="layer isolate absolute inset-0 font-main text-words text-[length:calc(17px*var(--ts))] @min-[900px]:text-[length:calc(21px*var(--ts))] @min-[1200px]:text-[length:calc(22px*var(--ts))]"
  >
    {#if $view.kind === 'play'}
      {#if hud}<Hud {hud} values={hudValues} players={$players} />{/if}
      {#if $touchShown}<TouchControls />{/if}
      <ActionHints touch={$touchShown} />
    {:else if $view.kind === 'replay'}
      <!-- A replay: the HUD shows what it showed, with a cross where pause was, and the bar under the picture. -->
      {#if hud}<Hud {hud} values={hudValues} players={$players} replaying />{/if}
      {#if !modal && $filming}<SavingBar />{:else if !modal}<SaveButtons /><ReplayBar />{/if}
    {:else if !modal && ($view.kind === 'screen' || $view.kind === 'ask')}
      <!-- Under a dialog the screen is not drawn: one question at a time, and nothing of it shows around the card. -->
      {@const screen = $view.kind === 'screen' ? $view.screen : asking($view.word)}
      {#if editing}<TouchControls editing />{/if}
      <div
        class={[
          'view absolute inset-0 pb-(--popups)',
          screen.layout === 'splash'
            ? 'splashing block pointer-events-auto'
            : screen.layout === 'panel'
              ? 'panel flex justify-center items-start pointer-events-none @min-[600px]:pt-7'
              : 'flex justify-center items-end pointer-events-auto @min-[600px]:items-center',
        ]}
      >
        {#if screen.layout !== 'splash' && screen.layout !== 'panel'}<div
            class="scrim absolute inset-0 bg-(--scrim)"
            use:enter={'scrim'}
          ></div>{/if}
        {#key $view.kind === 'screen' ? screen.id : $view.word}
          <Screen {screen} />
        {/key}
      </div>
    {/if}
    {#if modal}
      <!-- A full dialog is a page of its own: it fills the box, with no dimmed game and no room kept for pop-ups. -->
      <div
        class="modal absolute inset-0 z-3 [container-type:size] flex justify-center pointer-events-auto {modal.full
          ? 'items-stretch'
          : 'pb-(--popups) items-end @min-[600px]:items-center'}"
      >
        {#if !modal.full}<div class="scrim absolute inset-0 bg-(--scrim)" use:enter={'scrim'}></div>{/if}
        {#key modal}<Dialog dialog={modal} {t} look={host.look} answer={answerModal} />{/key}
      </div>
    {/if}
    <SavingSign overScreen={$view.kind !== 'play'} underPause={$view.kind === 'play' && $touchShown} />
    <Popups parts={host.parts} {t} look={host.look} />
    <PlayOverlays {stats} view={$view} />
  </div>
</div>

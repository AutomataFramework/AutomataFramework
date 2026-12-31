<script lang="ts">
  import { setContext, type Snippet } from 'svelte'
  import type { ReadableAtom as Readable } from 'nanostores'
  import type { Hud as HudFile, Theme } from '../formats/screen-schemas.ts'
  import Turn from '../turns/Turn.svelte'
  import Hud from '../hud/Hud.svelte'
  import { signalVars } from '../signal-colours/signals.ts'
  import { applyTheme } from '../ui-v2/apply.ts'
  import { cssVars } from '../theme/css.ts'
  import { showPlayers } from '../theme/default.ts'
  import { enter, moves } from '../theme/moves.ts'
  import { levelStyle } from '../settings/settings.ts'
  import type { Host, View } from '../host/host.ts'
  import Face from '../action-hints/Face.svelte'
  import { faceOf } from '../action-hints/face.ts'
  import Arc from '../touch-arc/Arc.svelte'
  import type { Offer } from '../touch-arc/roles.ts'
  import ActionHints from '../action-hints/ActionHints.svelte'
  import PlayOverlays from '../overlays/play-overlays/PlayOverlays.svelte'
  import Dialog from '../parts/Dialog.svelte'
  import type { Feedback } from '@automataframework/core'
  import ToastLane from '../hud-zones/ToastLane.svelte'
  import Signpost from '../feedback/signpost/Signpost.svelte'
  import Popups from '../parts/Popups.svelte'
  import type { Dialog as DialogFile } from '../parts/parts.ts'
  import SavingSign from '../saves/saves-screen/SavingSign.svelte'
  import Screen from '../screens/Screen.svelte'
  import ReplayBar from '../replay/ReplayBar.svelte'
  import SavingBar from '../film/SavingBar.svelte'
  import { createRootInput } from './input.ts'
  import type { Screen as ScreenFile } from '../formats/screen-schemas.ts'
  import { screenClasses } from './view.ts'

  let {
    host,
    theme,
    view,
    hud,
    hudValues,
    asking,
    players,
    touchShown,
    stats,
  }: {
    host: Host
    theme: Theme | undefined
    view: Readable<View>
    hud: Readable<HudFile | undefined>
    hudValues: Readable<string[]>
    /** The built-in question: a screen made from the words of the question the flow asks. */
    asking: (word: string) => ScreenFile
    /** How many players play now. */
    players: Readable<number>
    /** True while the on-screen controls show in play: after a touch, and not after keys or a pad. */
    touchShown: Readable<boolean>
    stats: () => { fps: number; lowest: number }
  } = $props()
  // svelte-ignore state_referenced_locally
  setContext('host', {
    ...host,
    get look() {
      return look
    },
  })
  // svelte-ignore state_referenced_locally
  const { settings, t, turn, controls, usingPad } = host
  // svelte-ignore state_referenced_locally
  const { open, talk, held } = host.game
  let quick = $state<Snippet>()
  setContext('automata-quick', (slot: Snippet) => {
    quick = slot
    return () => {
      quick = undefined
    }
  })
  let offer = $state<Offer>()
  let sign = $state<Extract<Feedback, { type: 'sign' }>>()
  const playing = $derived($view.kind === 'play' && !$open)
  const gameKeys = $derived(playing && $talk === null)
  const paused = $derived($view.kind === 'screen' && $view.paused)
  const showHud = $derived(playing || paused || $view.kind === 'replay')
  const turning = turn.asking
  const look = $derived(host.lookAt($settings.palette, $settings.playerOrder))
  $effect(() => showPlayers(look))
  const signals = $derived(signalVars(look, $settings.palette, $settings.contrast))
  // svelte-ignore state_referenced_locally
  const { dialog, popups } = host.parts
  // svelte-ignore state_referenced_locally
  const { asking: sideways } = host.sideways
  // svelte-ignore state_referenced_locally
  const { saving: filming, saved, savedGameOnly } = host.film
  // "Video saved to this device", or to the host by its own name, never translated.
  const said = $derived($saved && `${$saved}Saved${host.saveFiles === 'handoff' ? 'ToHost' : 'Here'}`)
  const turnIt: DialogFile = {
    title: 'turnSideways',
    body: 'turnSidewaysBody',
    buttons: [{ id: 'upright', label: 'playUpright', main: true }],
    safe: 'upright',
  }
  /** What waits for an answer over everything: a dialog, else the turn-sideways prompt. */
  const modal = $derived($dialog ?? ($sideways ? turnIt : null))
  const hasHud = $derived((playing && Boolean($hud || $held || $talk || host.game.select())) || $view.kind === 'replay')
  const hasToast = $derived(gameKeys && !modal && $popups.some((item) => item.count !== undefined))
  const hudVisible = $derived(
    showHud && Boolean(hasHud || hasToast || sign || (playing && !$held && !$touchShown && (offer || quick))),
  )
  const returning = $derived(modal?.title === 'fullscreenLeft' && !modal.body)
  const answerModal = (id: string): void => ($dialog ? host.parts.answer(id) : host.sideways.playUpright())
  const levels = $derived(levelStyle({ ...$settings, readableFont: $settings.readableFont && host.readableFont }))

  function styleShell(node: HTMLElement) {
    node.style.cssText = levels.vars
    node.style.setProperty('--good', signals['--good'])
    node.style.setProperty('--bad', signals['--bad'])
    for (const [name, value] of Object.entries(cssVars(look))) node.style.setProperty(name, value)
    return applyTheme(node, theme)
  }

  // The stage's width, for the sheet-or-card choice in the shapes.
  let width = $state(0)
  $effect(() => host.setStageWidth(width))

  let root: HTMLElement | undefined = $state()
  // svelte-ignore state_referenced_locally
  const { keydown, letGo, noteFocus, padPress, goBack, padScroll, onViewChange } = createRootInput(
    host,
    view,
    () => root,
  )
  export { padPress, goBack, padScroll }
  $effect(() => view.listen(onViewChange))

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
  class:filming={!!$filming}
  class:replaying={$view.kind === 'replay'}
  class="automata-shell {levels.classes} [&:not(:lang(ja),:lang(zh))]:[word-break:keep-all]"
  {@attach styleShell}
  bind:this={root}
  bind:clientWidth={width}
  use:moves
  onfocusin={noteFocus}
>
  <div
    style:--warn={signals['--warn']}
    class="layer isolate absolute inset-0 font-main text-words text-[length:calc(17px*var(--ts))] @min-[900px]:text-[length:calc(21px*var(--ts))] @min-[1200px]:text-[length:calc(22px*var(--ts))]"
  >
    {#snippet buttons()}
      {#if playing && !$held}
        <Arc touch={$touchShown} {quick} {offer}>
          {#snippet keycap()}
            <Face
              face={faceOf(
                $controls.find((row) => row.id === 'use'),
                $usingPad,
              )}
            />
          {/snippet}
        </Arc>
      {/if}
    {/snippet}
    <div
      data-part="hud"
      inert={paused || !!$open}
      style:visibility={$open ? 'hidden' : undefined}
      hidden={!hudVisible}
      aria-hidden={$filming ? true : undefined}
    >
      {#if playing}
        {#key $hud}
          {#if hasHud}<Hud hud={$hud} values={hudValues} players={$players} />{/if}
        {/key}
      {:else if $view.kind === 'replay'}
        <Hud hud={$hud} values={hudValues} players={$players} replaying />
      {/if}
      {#if hudVisible}{@render buttons()}{/if}
      <ToastLane showing={gameKeys && !modal} />
      <Signpost sign={showHud ? sign : undefined} dismiss={() => (sign = undefined)} />
    </div>
    {#if playing}
      {#if !hudVisible}{@render buttons()}{/if}
      {#if !$held}<ActionHints touch={$touchShown} bind:offer />{/if}
    {:else if $view.kind === 'replay'}
      {#if !modal}
        {#if said}<span data-film="out" class="film-saved" role="status"
            >{$t(said, { host: host.destination })}: {$t($savedGameOnly ? 'saveGameOnly' : 'saveWholeScreen')}</span
          >{/if}
        {#if $filming}<SavingBar />{:else}<ReplayBar />{/if}{/if}
    {:else if (!modal || returning) && ($view.kind === 'screen' || $view.kind === 'ask')}
      <!-- Preserve menu position while the full-screen card hides it. -->
      {@const screen = $view.kind === 'screen' ? $view.screen : asking($view.word)}
      {#if editing}<Arc editing />{/if}
      <div inert={returning} class={[screenClasses(screen.layout), returning && 'invisible']}>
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
        data-film="still"
        class="modal absolute inset-0 z-3 [container-type:size] flex justify-center pointer-events-auto {modal.full
          ? 'items-stretch bg-page'
          : 'pb-(--popups) items-end @min-[600px]:items-center'}"
      >
        {#if !modal.full}<div class="scrim absolute inset-0 bg-(--scrim)" use:enter={'scrim'}></div>{/if}
        {#key modal}<Dialog dialog={modal} {t} {look} answer={answerModal} />{/key}
      </div>
    {/if}
    <SavingSign overScreen={$view.kind !== 'play'} underPause={$view.kind === 'play' && $touchShown} />
    <Popups parts={host.parts} {t} {look} />
    <div style="display:contents" aria-hidden={$filming ? true : undefined}>
      <PlayOverlays bind:sign under={!!modal || $turning} {stats} view={$view} />
    </div>
    {#if $turning}
      <Turn
        landscape={turn.way === 'landscape'}
        still={$settings.motion !== 0}
        title={$t(turn.way === 'landscape' ? 'turnToLandscape' : 'turnToPortrait')}
        label={$t('turnCannot')}
        corner={look.corners.button}
        dismiss={turn.dismiss}
      />
    {/if}
  </div>
</div>

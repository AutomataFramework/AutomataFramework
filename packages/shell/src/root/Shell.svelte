<script lang="ts">
  import { setContext } from 'svelte'
  import type { ReadableAtom as Readable } from 'nanostores'
  import type { Hud as HudFile } from '../formats/screen-schemas.ts'
  import Turn from '../turns/Turn.svelte'
  import Hud from '../hud/Hud.svelte'
  import { signalVars } from '../signal-colours/signals.ts'
  import { cssVars } from '../theme/css.ts'
  import { showPlayers } from '../theme/default.ts'
  import { enter, moves } from '../theme/moves.ts'
  import { levelStyle } from '../settings/settings.ts'
  import type { Host, View } from '../host/host.ts'
  import TouchControls from '../touch-controls/TouchControls.svelte'
  import ActionHints from '../action-hints/ActionHints.svelte'
  import PlayOverlays from '../overlays/play-overlays/PlayOverlays.svelte'
  import Dialog from '../parts/Dialog.svelte'
  import NoticeLane from '../notices/NoticeLane.svelte'
  import Popups from '../parts/Popups.svelte'
  import type { Dialog as DialogFile } from '../parts/parts.ts'
  import SavingSign from '../saves/saves-screen/SavingSign.svelte'
  import Screen from '../screens/Screen.svelte'
  import ReplayBar from '../replay/ReplayBar.svelte'
  import SaveButtons from '../saves/save-buttons/SaveButtons.svelte'
  import SavingBar from '../film/SavingBar.svelte'
  import { createRootInput } from './input.ts'
  import type { Screen as ScreenFile } from '../formats/screen-schemas.ts'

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
  setContext('host', host)
  // svelte-ignore state_referenced_locally
  const { settings, t, turn } = host
  // svelte-ignore state_referenced_locally
  const { open, talk, held } = host.game
  const gameKeys = $derived($view.kind === 'play' && !$open && $talk === null)
  const turning = turn.asking
  const look = $derived(host.lookAt($settings.palette, $settings.playerOrder))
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
  const returning = $derived(modal?.title === 'fullscreenLeft' && !modal.body)
  const answerModal = (id: string): void => ($dialog ? host.parts.answer(id) : host.sideways.playUpright())
  const levels = $derived(levelStyle({ ...$settings, readableFont: $settings.readableFont && host.readableFont }))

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
  data-filming={$filming ? '' : undefined}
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
    {#if $view.kind === 'play' && !$open}
      {#key $hud}
        {#if $hud || $held || $talk || host.game.select()}<Hud hud={$hud} values={hudValues} players={$players} />{/if}
      {/key}
      {#if !$held && $touchShown}<TouchControls />{/if}
      {#if !$held}<ActionHints touch={$touchShown} />{/if}
    {:else if $view.kind === 'replay'}
      <!-- A replay: the HUD shows what it showed, with a cross where pause was, and the bar under the picture. -->
      {#if $hud}<Hud hud={$hud} values={hudValues} players={$players} replaying />{/if}
      {#if !modal}<SaveButtons />{#if $filming}<SavingBar />{:else}<ReplayBar />{/if}{/if}
    {:else if (!modal || returning) && ($view.kind === 'screen' || $view.kind === 'ask')}
      <!-- Preserve menu position while the full-screen card hides it. -->
      {@const screen = $view.kind === 'screen' ? $view.screen : asking($view.word)}
      {#if editing}<TouchControls editing />{/if}
      <div
        inert={returning}
        class={[
          'view absolute inset-0 pb-(--popups)',
          returning && 'invisible',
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
        data-film="still"
        class="modal absolute inset-0 z-3 [container-type:size] flex justify-center pointer-events-auto {modal.full
          ? 'items-stretch bg-page'
          : 'pb-(--popups) items-end @min-[600px]:items-center'}"
      >
        {#if !modal.full}<div class="scrim absolute inset-0 bg-(--scrim)" use:enter={'scrim'}></div>{/if}
        {#key modal}<Dialog dialog={modal} {t} look={host.look} answer={answerModal} />{/key}
      </div>
    {/if}
    <SavingSign overScreen={$view.kind !== 'play'} underPause={$view.kind === 'play' && $touchShown} />
    <NoticeLane showing={gameKeys && !modal} />
    <Popups parts={host.parts} {t} look={host.look} />
    <div style="display:contents" aria-hidden={$filming ? true : undefined}>
      <PlayOverlays under={!!modal || $turning} {stats} view={$view} />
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

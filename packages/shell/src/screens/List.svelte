<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import { languageName } from '../words/words.ts'
  import { mainSaveSlot, plays, saveSlots, savesInOrder } from '../saves/saves-screen/saves-screen.ts'
  import SaveCard from '../saves/saves-screen/SaveCard.svelte'
  import { gridPx as nudge, sizeLevel } from '../touch-layout/places.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/screen-schemas.ts'
  import * as ui from '../theme/classes.ts'
  import Credits from '../credits/Credits.svelte'
  import Steps from './Steps.svelte'
  import ControlRows from '../controls/ControlRows.svelte'
  import Layouts from '../controls/Layouts.svelte'
  import TapSwitch from '../controls/TapSwitch.svelte'
  import Subtitle from '../subtitles/Subtitle.svelte'
  import AccessRows from '../rows/access-rows/AccessRows.svelte'

  let { item }: { item: Extract<Item, { type: 'list' }> } = $props()
  const host = getContext<Host>('host')
  const { t, settings, savesChanged, touchControls, touchPick, controls } = host
  const taps = host.touchEdit.taps
  const sizeWords = ['sizeSmall', 'sizeNormal', 'sizeBig', 'sizeBiggest']

  const details = $derived(item.details ?? [])
  const saving = $derived(item.does === 'save')
  const all = $derived.by(() => {
    void $savesChanged
    return item.from === 'saves' ? host.saves(details.map((d) => d.shows)) : []
  })
  const rows = $derived(saving ? saveSlots(all) : savesInOrder(all))
  // Loading: the first card when it plays (the Autosave, else the newest). Saving: the first empty slot, else the oldest.
  const main = $derived(saving ? mainSaveSlot(all) : rows[0] && plays(rows[0]) ? rows[0].slot : '')
  const picked = $derived($touchControls[$touchPick])
  const plainButton = ui.button({})
  const mainButton = ui.button({ main: true })
  const lined = ui.button({ lineUp: true })
</script>

{#snippet plain(word: string, onclick: () => void)}
  <button class="item {plainButton.button}" use:shape={{ corner: host.look.corners.button }} {onclick}>
    <span class="lbl {plainButton.label}">{$t(word)}</span>
  </button>
{/snippet}
{#snippet turned(on: boolean)}
  <span class="sw {ui.switchSide}">
    <span>{$t(on ? 'on' : 'off')}</span>
    <span class="track {ui.track}"><span class="knob {ui.knob}"></span></span>
  </span>
{/snippet}

{#if item.from === 'languages'}
  {#each host.languages as code (code)}
    <button
      class="item radio {lined.button}"
      role="radio"
      aria-checked={$settings.language === code}
      lang={code}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.changeLanguage(code)}
    >
      <span class="lbl {lined.label}">{languageName(code)}</span>
      <span class="tick {ui.tick}" aria-hidden="true">{$settings.language === code ? '✓' : ''}</span>
    </button>
  {/each}
{:else if item.from === 'saves'}
  {#each rows as row (row.slot)}
    <SaveCard {row} main={row.slot === main} {saving} {details} />
  {/each}
{:else if item.from === 'difficulty' && host.ui.difficulty}
  {@const DifficultyRow = host.ui.difficulty.row}
  <DifficultyRow />
{:else if item.from === 'controls'}
  <ControlRows />
{:else if item.from === 'layouts'}
  <Layouts />
{:else if item.from === 'tap'}
  <TapSwitch />
{:else if item.from === 'subtitles'}
  <div class="rounded-[8px] bg-[#1c2b3a] p-[8px]">
    <Subtitle words={$t('speakerSays', { speaker: $t('subtitleSampleSpeaker'), words: $t('subtitleSample') })} />
  </div>
{:else if item.from === 'presets' || item.from === 'palettes'}
  <AccessRows from={item.from} {turned} />
{:else if item.from === 'touch'}
  {#if picked}
    <Steps
      label={picked.label}
      levels={sizeWords}
      value={sizeLevel(picked.place)}
      less="smaller"
      more="bigger"
      onchange={(level) => host.resizeTouch($touchPick, level - sizeLevel(picked.place))}
    />
    <div
      class="item nudge {ui.setting}"
      role="group"
      aria-label={$t('moveIt')}
      use:shape={{ corner: host.look.corners.button }}
    >
      <span class="lbl {ui.label}">{$t('moveIt')}</span>
      <div class="stepper {ui.stepper}">
        {#each [['moveLeft', '←', -nudge, 0], ['moveUp', '↑', 0, -nudge], ['moveDown', '↓', 0, nudge], ['moveRight', '→', nudge, 0]] as const as [word, arrow, dx, dy] (word)}
          <button
            class="step {ui.step}"
            aria-label="{$t(picked.label)}: {$t(word)}"
            use:shape={{ corner: host.look.corners.small }}
            onclick={() => host.nudgeTouch($touchPick, dx, dy)}>{arrow}</button
          >
        {/each}
      </div>
    </div>
    {#if $touchControls.length > 1}
      {@render plain('nextControl', () => touchPick.set(($touchPick + 1) % $touchControls.length))}
    {/if}
    {#if picked.kind === 'button' && $controls.find((row) => row.id === picked.action)?.canTap}
      {@const on = $taps.includes(picked.action)}
      <button
        class="item switch {lined.button}"
        role="switch"
        aria-checked={on}
        use:shape={{ corner: host.look.corners.button }}
        onclick={() => host.touchEdit.setTap(picked.action, !on)}
      >
        <span class="lbl {lined.label}">{$t('holdTap')}</span>
        {@render turned(on)}
      </button>
    {/if}
    {@render plain('putBack', () => host.resetTouch())}
  {/if}
  <!-- Nothing is kept until Save; Cancel (or Escape, B or the browser's Back) leaves it as it was. -->
  <button
    class="item {mainButton.button}"
    use:shape={{ corner: host.look.corners.button, skin: 'primary' }}
    onclick={() => {
      host.touchEdit.save()
      host.send('back')
    }}
  >
    <span class="lbl {mainButton.label}">{$t('save')}</span>
  </button>
  {@render plain('cancel', () => host.send('back'))}
{:else}
  <Credits moving={!!item.scrolls && !$settings.motion} />
{/if}

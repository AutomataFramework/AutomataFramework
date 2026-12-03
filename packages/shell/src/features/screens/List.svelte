<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import { languageName } from '../words/words.ts'
  import { savedWhen, savesInOrder } from '../saves-screen/saves-screen.ts'
  import { nudge, sizeLevel } from '../touch-controls/layout.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/formats.ts'
  import * as ui from '../theme/classes.ts'
  import Steps from './Steps.svelte'
  import ControlRows from '../controls-screen/ControlRows.svelte'
  import Layouts from '../controls-screen/Layouts.svelte'
  import { paletteNames } from '../theme/palettes.ts'

  let { item }: { item: Extract<Item, { type: 'list' }> } = $props()
  const host = getContext<Host>('host')
  const { t, settings, savesChanged, touchControls, touchPick, controls } = host
  const taps = host.touchEdit.taps
  const presets = host.access.presets
  const presetWords = { seeing: 'helpSeeing', hearing: 'helpHearing', buttons: 'helpButtons' } as const
  const sizeWords = ['sizeSmall', 'sizeNormal', 'sizeBig', 'sizeBiggest']

  const details = $derived(item.details ?? [])
  const rows = $derived.by(() => {
    void $savesChanged
    return item.from === 'saves' ? savesInOrder(host.saves(details.map((d) => d.shows))) : []
  })
  const line = (values: string[], at: number): string =>
    [
      ...details.map((d, i) => `${$t(d.label)} ${values[i] ?? ''}`.trim()),
      savedWhen(at, Date.now(), $settings.language, $t('today')),
    ].join(' · ')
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
      onclick={() => host.set('language', code)}
    >
      <span class="lbl {lined.label}">{languageName(code)}</span>
      <span class="tick {ui.tick}" aria-hidden="true">{$settings.language === code ? '✓' : ''}</span>
    </button>
  {/each}
{:else if item.from === 'saves'}
  {#each rows as row, i (row.slot)}
    <button
      class={[
        'item save',
        ui.save(i === 0 && !row.empty && !row.unread),
        { primary: i === 0 && !row.empty && !row.unread },
      ]}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.send(`slot-${row.slot}`)}
    >
      <span class="lbl {ui.label}">{row.slot === 'auto' ? $t('autosave') : $t('slot', { number: row.slot })}</span>
      <small class={ui.small}
        >{row.empty ? $t('empty') : row.unread ? $t('saveTooNew') : line(row.values, row.savedAt)}</small
      >
    </button>
  {/each}
{:else if item.from === 'controls'}
  <ControlRows />
{:else if item.from === 'layouts'}
  <Layouts />
{:else if item.from === 'presets'}
  {#each Object.entries(presetWords) as [name, word] (name)}
    {@const on = $presets.includes(name as keyof typeof presetWords)}
    <!-- With the font, Help seeing also turns on the letters made for dyslexia, and its line says so. -->
    {@const says = name === 'seeing' && host.readableFont ? 'helpSeeingSaysLetters' : `${word}Says`}
    <button
      class="item switch preset {lined.button}"
      role="switch"
      aria-checked={on}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.access.setPreset(name as keyof typeof presetWords, !on)}
    >
      <span class="lbl {lined.label}">{$t(word)} <small class={ui.says}>{$t(says)}</small></span>
      {@render turned(on)}
    </button>
  {/each}
{:else if item.from === 'palettes'}
  {#each paletteNames as name, palette (name)}
    <button
      class="item radio {lined.button}"
      role="radio"
      aria-checked={$settings.palette === palette}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.set('palette', palette as typeof $settings.palette)}
    >
      <span class="lbl {lined.label}"
        >{#each host.lookAt(palette).colours.player.slice(0, 2) as colour, player (player)}<i
            class="swatch {ui.swatch}"
            style:background={colour}
          ></i>{/each}{$t(`palette${name[0]?.toUpperCase()}${name.slice(1)}`)}</span
      >
      <span class="tick {ui.tick}" aria-hidden="true">{$settings.palette === palette ? '✓' : ''}</span>
    </button>
  {/each}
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
            onclick={() => host.moveTouch($touchPick, picked.place.x + dx, picked.place.y + dy)}>{arrow}</button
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
    use:shape={{ corner: host.look.corners.button }}
    onclick={() => {
      host.touchEdit.save()
      host.send('back')
    }}
  >
    <span class="lbl {mainButton.label}">{$t('save')}</span>
  </button>
  {@render plain('cancel', () => host.send('back'))}
{:else}
  {#each host.credits()?.lines ?? [] as line (line.role)}
    <div class="credit {ui.credit}">
      <small class={ui.role}>{$t(line.role)}</small>
      <span>{line.names.join(', ')}</span>
    </div>
  {/each}
{/if}

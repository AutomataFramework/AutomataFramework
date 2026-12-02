<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import { languageName } from '../words/words.ts'
  import { savedWhen, savesInOrder } from '../saves-screen/saves-screen.ts'
  import { nudge, sizeLevel } from '../touch-controls/layout.ts'
  import { touchSizes } from '../settings/settings.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/formats.ts'

  let { item }: { item: Extract<Item, { type: 'list' }> } = $props()
  const host = getContext<Host>('host')
  const { t, settings, savesChanged, controls, usingPad, usingMouse, capturing, tapping, touchControls, touchPick } =
    host
  const presets = host.access.presets
  const presetWords = { seeing: 'helpSeeing', hearing: 'helpHearing', buttons: 'helpButtons' } as const
  /** What a key cap shows: the pad's button after a pad, the click after the mouse, else the key. */
  const cap = (row: (typeof $controls)[number]): string =>
    $usingPad ? row.pad : $usingMouse && row.mouse ? $t(row.mouse) : row.key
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
</script>

{#if item.from === 'languages'}
  {#each host.languages as code (code)}
    <button
      class="item radio"
      role="radio"
      aria-checked={$settings.language === code}
      lang={code}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.set('language', code)}
    >
      <span class="lbl">{languageName(code)}</span>
      <span class="tick" aria-hidden="true">{$settings.language === code ? '✓' : ''}</span>
    </button>
  {/each}
{:else if item.from === 'saves'}
  {#each rows as row, i (row.slot)}
    <button
      class="item save"
      class:primary={i === 0 && !row.empty && !row.unread}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.send(`slot-${row.slot}`)}
    >
      <span class="lbl">{row.slot === 'auto' ? $t('autosave') : $t('slot', { number: row.slot })}</span>
      <small>{row.empty ? $t('empty') : row.unread ? $t('saveTooNew') : line(row.values, row.savedAt)}</small>
    </button>
  {/each}
{:else if item.from === 'controls'}
  {#each $controls as row (row.id)}
    <div class="item bind" use:shape={{ corner: host.look.corners.button }}>
      <span class="lbl">{$t(row.label)}</span>
      {#if row.kind === 'stick'}
        <span class="key fixed" use:shape={{ corner: host.look.corners.small }}>{$t('arrows')}</span>
      {:else}
        <button
          class="key"
          aria-label="{$t(row.label)}: {$capturing === row.id ? $t('pressKey') : cap(row)}"
          use:shape={{ corner: host.look.corners.small }}
          onclick={() => host.capture($capturing === row.id ? null : row.id)}
          >{$capturing === row.id ? $t('pressKey') : cap(row)}</button
        >
      {/if}
    </div>
  {/each}
  {#if $controls.some((row) => row.canTap)}
    <button
      class="item switch"
      role="switch"
      aria-checked={$tapping}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.setTapping(!$tapping)}
    >
      <span class="lbl">{$t('holdTap')}</span>
      <span class="sw">
        <span>{$t($tapping ? 'on' : 'off')}</span>
        <span class="track"><span class="knob"></span></span>
      </span>
    </button>
  {/if}
  <button class="item" use:shape={{ corner: host.look.corners.button }} onclick={() => host.access.putControlsBack()}>
    <span class="lbl">{$t('putControlsBack')}</span>
  </button>
{:else if item.from === 'presets'}
  {#each Object.entries(presetWords) as [name, word] (name)}
    {@const on = $presets.includes(name as keyof typeof presetWords)}
    <button
      class="item switch preset"
      role="switch"
      aria-checked={on}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.access.setPreset(name as keyof typeof presetWords, !on)}
    >
      <span class="lbl">{$t(word)} <small>{$t(`${word}Says`)}</small></span>
      <span class="sw">
        <span>{$t(on ? 'on' : 'off')}</span>
        <span class="track"><span class="knob"></span></span>
      </span>
    </button>
  {/each}
{:else if item.from === 'touch'}
  {#if picked}
    <div class="item steps" role="group" aria-label={$t(picked.label)} use:shape={{ corner: host.look.corners.button }}>
      <span class="lbl">{$t(picked.label)}</span>
      <div class="stepper">
        <button
          class="step"
          disabled={sizeLevel(picked.place) <= 0}
          aria-label="{$t(picked.label)}: {$t('smaller')}"
          use:shape={{ corner: host.look.corners.small }}
          onclick={() => host.resizeTouch($touchPick, -1)}>−</button
        >
        <span class="stepval" aria-live="polite">
          <span>{$t(sizeWords[sizeLevel(picked.place)] ?? 'sizeNormal')}</span>
          <span class="pips" aria-hidden="true">
            {#each { length: touchSizes.length - 1 } as _, i (i)}<i class:on={i < sizeLevel(picked.place)}></i>{/each}
          </span>
        </span>
        <button
          class="step"
          disabled={sizeLevel(picked.place) >= touchSizes.length - 1}
          aria-label="{$t(picked.label)}: {$t('bigger')}"
          use:shape={{ corner: host.look.corners.small }}
          onclick={() => host.resizeTouch($touchPick, 1)}>+</button
        >
      </div>
    </div>
    <div class="item nudge" role="group" aria-label={$t('moveIt')} use:shape={{ corner: host.look.corners.button }}>
      <span class="lbl">{$t('moveIt')}</span>
      <div class="stepper">
        {#each [['moveLeft', '←', -nudge, 0], ['moveUp', '↑', 0, -nudge], ['moveDown', '↓', 0, nudge], ['moveRight', '→', nudge, 0]] as const as [word, arrow, dx, dy] (word)}
          <button
            class="step"
            aria-label="{$t(picked.label)}: {$t(word)}"
            use:shape={{ corner: host.look.corners.small }}
            onclick={() => host.moveTouch($touchPick, picked.place.x + dx, picked.place.y + dy)}>{arrow}</button
          >
        {/each}
      </div>
    </div>
    {#if $touchControls.length > 1}
      <button
        class="item"
        use:shape={{ corner: host.look.corners.button }}
        onclick={() => touchPick.set(($touchPick + 1) % $touchControls.length)}
      >
        <span class="lbl">{$t('nextControl')}</span>
      </button>
    {/if}
    <button class="item" use:shape={{ corner: host.look.corners.button }} onclick={() => host.resetTouch()}>
      <span class="lbl">{$t('putBack')}</span>
    </button>
  {/if}
{:else}
  {#each host.credits()?.lines ?? [] as line (line.role)}
    <div class="credit">
      <small>{$t(line.role)}</small>
      <span>{line.names.join(', ')}</span>
    </div>
  {/each}
{/if}

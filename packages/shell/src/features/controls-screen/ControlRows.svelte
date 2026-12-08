<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'
  import { type HintInput, keyInput } from '../controls-banner/hints.ts'
  import { mostKeys } from '../remap/remap.ts'

  const host = getContext<Host>('host')
  const { t, controls, usingPad, usingMouse, capturing, capturePlace, tapping, controlStatus, has } = host
  /** Rows of actions are drawn only where keys or a pad can press them; the tap switch is for touch too. */
  const showRows = $derived($has.keys || $has.pad)
  /** A stick's key cap: its keys after a swap, else the word for the four arrows (`keyInput`, shared with the strip). */
  const capText = (input: HintInput): string => ('word' in input ? $t(input.word) : 'cap' in input ? input.cap : '')
  /** A row's caps: the pad's input after a pad; after the mouse, its click in the first place; else its keys. */
  const capsOf = (row: (typeof $controls)[number]): string[] => {
    if ($usingPad) return [row.pad]
    const keys = row.keys.length > 0 ? row.keys : ['–']
    return $usingMouse && row.mouse ? [$t(row.mouse), ...keys.slice(1)] : keys
  }
  const waiting = (id: string, at: number): boolean => $capturing === id && $capturePlace === at
  const plainButton = ui.button({})
  const lined = ui.button({ lineUp: true })
  // The line starts empty each time the screen opens: it says only what was done here.
  onMount(() => host.reportControls(null))
</script>

{#snippet cap(id: string, label: string, at: number, text: string)}
  <button
    class="key {ui.key} max-w-full"
    aria-label="{$t(label)}: {waiting(id, at) ? $t('pressKey') : text}"
    use:shape={{ corner: host.look.corners.small }}
    onclick={() => host.capture(waiting(id, at) ? null : id, at)}>{waiting(id, at) ? $t('pressKey') : text}</button
  >
{/snippet}

{#if showRows}
  {#each $controls as row (row.id)}
    <div class="item bind {ui.setting}" use:shape={{ corner: host.look.corners.button }}>
      <span class="lbl {ui.label}">{$t(row.label)}</span>
      <!-- The caps and the reset icon share the rest of the line: the caps wrap, the icon stays at the right end. -->
      <span class="end flex flex-[1_1_0] min-w-0 items-center justify-end gap-3">
        <span class="caps flex min-w-0 flex-wrap justify-end gap-3">
          {#if row.kind === 'stick'}
            <span class="key held {row.key ? ui.stickKeys : ui.key}" use:shape={{ corner: host.look.corners.small }}
              >{capText(keyInput(row))}</span
            >
          {:else}
            <!-- One cap per place, kept across a change of device so a press that changes it still lands on it. -->
            {#each capsOf(row) as text, at (at)}
              {@render cap(row.id, row.label, at, text)}
            {/each}
            {#if !$usingPad && row.keys.length > 0 && row.keys.length < mostKeys}
              {@render cap(row.id, row.label, row.keys.length, $t('addKey'))}
            {/if}
          {/if}
        </span>
        <!-- A reset icon, as games show it (owner 2026-12-08): its words are only its name, never a caption. -->
        <button
          class="reset {ui.step}"
          aria-label={$t('rowBack', { action: $t(row.label) })}
          use:shape={{ corner: host.look.corners.small }}
          onclick={() => host.resetAction(row.id)}
        >
          <svg
            class="icon size-[0.9em]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg
          >
        </button>
      </span>
    </div>
  {/each}
{/if}
{#if $controls.some((row) => row.canTap)}
  <button
    class="item switch {lined.button}"
    role="switch"
    aria-checked={$tapping}
    use:shape={{ corner: host.look.corners.button }}
    onclick={() => host.setTapping(!$tapping)}
  >
    <span class="lbl {lined.label}">{$t('holdTap')}</span>
    <span class="sw {ui.switchSide}">
      <span>{$t($tapping ? 'on' : 'off')}</span>
      <span class="track {ui.track}"><span class="knob {ui.knob}"></span></span>
    </span>
  </button>
{/if}
{#if showRows}
  <button
    class="item {plainButton.button}"
    use:shape={{ corner: host.look.corners.button }}
    onclick={() => {
      host.access.putControlsBack()
      host.reportControls({ word: 'allBack' })
    }}
  >
    <span class="lbl {plainButton.label}">{$t('putControlsBack')}</span>
  </button>
{/if}
<!-- The line is there with or without rows: "Use this layout" speaks on a page with touch only too. -->
<p class="controls-status {ui.notice}" aria-live="polite">{$controlStatus}</p>

<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../../theme/shape.ts'
  import type { Host } from '../../host/host.ts'
  import * as ui from '../../theme/classes.ts'
  import { paletteNames } from '../../local-input/palettes.ts'

  let { from, turned }: { from: 'presets' | 'palettes'; turned: import('svelte').Snippet<[boolean]> } = $props()
  const host = getContext<Host>('host')
  const { t, settings } = host
  const presets = host.access.presets
  const presetWords = { seeing: 'helpSeeing', hearing: 'helpHearing', buttons: 'helpButtons' } as const
  const lined = ui.button({ lineUp: true })
</script>

{#if from === 'presets'}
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
      <!-- Its line runs the row's whole width under the name and switch; in a short box (the example's 212 px) it gives
           way, so the open drop-down shows a whole row. -->
      <span class="lbl {lined.label}">{$t(word)}</span>
      {@render turned(on)}
      <small class="{ui.says} basis-full -mt-2 [@container(max-height:16em)]:hidden">{$t(says)}</small>
    </button>
  {/each}
{:else}
  {#each paletteNames as name, palette (name)}
    <button
      class="item radio {lined.button}"
      role="radio"
      aria-checked={$settings.palette === palette}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.set('palette', palette as typeof $settings.palette)}
    >
      <span class="lbl {lined.label}"
        >{#each host.lookAt(palette, $settings.playerOrder).colours.player.slice(0, 2) as colour, player (player)}<i
            class="swatch {ui.swatch}"
            style:background={colour}
          ></i>{/each}{$t(`palette${name[0]?.toUpperCase()}${name.slice(1)}`)}</span
      >
      <span class="tick {ui.tick}" aria-hidden="true">{$settings.palette === palette ? '✓' : ''}</span>
    </button>
  {/each}
{/if}

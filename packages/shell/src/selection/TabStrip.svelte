<script lang="ts">
  import { paths } from './paths.ts'
  import { insetFocus } from '../theme/classes.ts'
  let {
    labels,
    icons = [],
    selected,
    pick,
    compact = false,
    words = 'all',
    narrow = false,
  }: {
    labels: string[]
    icons?: string[]
    compact?: boolean
    words?: 'open' | 'all'
    narrow?: boolean
    selected: number
    pick(index: number): void
  } = $props()
</script>

<div class="tabs" class:compact class:narrow class:inner={words === 'open'}>
  {#each labels as label, index (index)}
    {@const icon = icons[index] ?? ''}
    <button class={insetFocus} aria-label={label} aria-pressed={index === selected} onclick={() => pick(index)}>
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        stroke="currentColor"
        fill="none"
        stroke-width="2"
        stroke-linejoin="round"
      >
        {#if paths[icon]}<path d={paths[icon]} />{:else}<circle cx="12" cy="12" r="10" /><text
            x="12"
            y="17"
            text-anchor="middle"
            fill="currentColor"
            stroke="none"
            font-size="14">{index + 1}</text
          >{/if}
      </svg>
      {#if !compact && (words === 'all' || selected === index)}<span>{label}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .tabs {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
    justify-content: center;
  }
  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 44px;
    min-height: 44px;
    padding: 0 8px;
    border-radius: 8px;
  }
  button[aria-pressed='true'] {
    background: var(--words);
    color: var(--page);
    text-decoration: underline;
  }
  .compact button {
    padding: 0;
  }
  :global(.contrast-2) button[aria-pressed='true'],
  .compact button[aria-pressed='true'] {
    box-shadow: inset 0 -4px var(--focus);
  }
  @container (max-width:339px) {
    .tabs {
      gap: 0;
    }
  }
</style>

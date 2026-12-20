<script lang="ts">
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
  const paths: Record<string, string> = {
    journal: 'M2 4Q7 2 12 5Q17 2 22 4V20Q17 18 12 21Q7 18 2 20ZM12 5V21',
    goals: 'M5 22V3H20L16 8L20 13H5',
    found: 'M2 9L7 3H17L22 9L12 21ZM2 9H22M8 9L12 21L16 9L12 3Z',
    talk: 'M3 4H21V17H11L6 21V17H3ZM7 9H17M7 12H13',
    tips: 'M9 17Q9 15 7 13A7 7 0 1 1 17 13Q15 15 15 17ZM10 21H14',
    inventory: 'M4 21V8Q12 1 20 8V21ZM8 21V14H16V21M9 5V2H15V5',
    equipment: 'M12 2L21 6V12Q20 18 12 22Q4 18 3 12V6Z',
    skills: 'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',
    map: 'M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22',
    stats: 'M4 21V14H8V21ZM10 21V4H14V21ZM16 21V9H20V21Z',
  }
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

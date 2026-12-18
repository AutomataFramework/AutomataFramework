<script lang="ts">
  /**
   * A player's mark: a shape from the theme's `playerMarks`, filled with that player's colour (`player`, from 0), and
   * the words "Player n", so players never differ by colour alone.
   */
  let {
    shape,
    label,
    player,
    compact = false,
  }: { shape: string; label: string; player: number; compact?: boolean } = $props()
</script>

<span class="mark">
  <svg
    viewBox="0 0 16 16"
    width="1em"
    height="1em"
    aria-hidden="true"
    style:fill="var(--player-{player + 1}, currentColor)"
  >
    {#if shape === 'square'}<rect x="2" y="2" width="12" height="12" />
    {:else if shape === 'triangle'}<path d="M8 1.5 15 14.5H1Z" />
    {:else if shape === 'diamond'}<path d="M8 1 15 8 8 15 1 8Z" />
    {:else if shape === 'star'}<path d="M8 1l2 5h5l-4 3.2 1.6 5.3L8 11.4 3.4 14.5 5 9.2 1 6h5Z" />
    {:else}<circle cx="8" cy="8" r="6.5" />{/if}
  </svg>
  {#if compact}<span role="img" aria-label={label}>{player + 1}</span>{:else}<span>{label}</span>{/if}
</span>

<script lang="ts">
  /** A ring that fills as a hold goes on: `share` from 0 to 1, drawn in the page with no picture file. */
  let { share, size }: { share: number; size: number } = $props()
</script>

<svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
  <circle cx="17" cy="17" r="14" fill="none" stroke="var(--muted)" stroke-width="3" />
  <circle
    cx="17"
    cy="17"
    r="14"
    fill="none"
    stroke="var(--words)"
    stroke-width="3"
    stroke-linecap="round"
    stroke-dasharray="88"
    stroke-dashoffset={88 * (1 - share)}
  />
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    rotate: -90deg;
  }
</style>

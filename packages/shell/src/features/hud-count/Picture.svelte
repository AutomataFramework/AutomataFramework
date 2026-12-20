<script lang="ts">
  /**
   * One picture of a HUD count: a heart, a star, a flag or a circle, filled, or drawn as an outline when it is one of the rest
   * (shape, not only colour). Drawn in the page, no picture file.
   */
  let { icon, filled }: { icon: 'heart' | 'star' | 'circle' | 'flag'; filled: boolean } = $props()
  const paths = {
    flag: 'M3 15V2L14 5.5 3 9Z',
    heart: 'M8 14.2 2.3 8.6A3.4 3.4 0 0 1 8 4.3a3.4 3.4 0 0 1 5.7 4.3Z',
    star: 'M8 1.5l1.9 4.3 4.6.4-3.5 3 1.1 4.6L8 11.4l-4.1 2.4 1.1-4.6-3.5-3 4.6-.4Z',
    circle: 'M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2Z',
  } as const
</script>

<svg
  class={['picture', !filled && 'empty']}
  viewBox="0 0 16 16"
  width="1.2em"
  height="1.2em"
  aria-hidden="true"
  fill={filled ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width="1.5"
  stroke-linejoin="round"><path d={paths[icon]} /></svg
>

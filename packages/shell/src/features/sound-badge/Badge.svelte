<script lang="ts">
  import type { arrange } from '../ring-layout/layout.ts'
  let { mark, size }: { mark: NonNullable<ReturnType<typeof arrange>>['marks'][number]; size: number } = $props()
  const icons = {
    steps: 'M7 3q4 0 3 9H4Q2 3 7 3M5 15h4v3H5zM17 7q4 0 3 9h-6q-2-9 3-9M15 19h4v2h-4z',
    door: 'M5 21V3h14v18H5M14 12h1',
    bell: 'M4 17q2-3 2-7a6 6 0 0 1 12 0q0 4 2 7ZM10 20h4',
    voice: 'M3 4h18v12h-9l-6 5v-5H3ZM7 10h10',
    pickup: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
    beast: 'M3 3l6 4h6l6-4-2 13-7 5-7-5ZM7 11l3 2m4 0 3-2',
    waves: 'M5 10v4m4-8v12m5-15v18m5-14v10',
  }
  const danger = $derived(mark.cue.danger)
  const half = $derived(size / 2)
</script>

<svg
  class="sound-mark"
  data-kind={mark.cue.markKind ?? 'waves'}
  width={size}
  height={size}
  style="position:absolute;overflow:visible;left:{mark.cx - half}px;top:{mark.cy - half}px"
  fill="#101722"
  stroke="white"
  stroke-width="2"
>
  <g transform="translate({half} {half})">
    {#each mark.wings as { side: sign, length }}
      <g transform="rotate({(mark.angle * 180) / Math.PI + 90}) scale({sign} 1)">
        <path class="wing" data-length={length} d="M{half - 3} -3h{length + 3}v6h-{length + 3}Z" />
        {#if danger}<path class="tooth" d="M{half} -3l4 -6 4 6" />{/if}
      </g>
    {/each}
    {#if danger}
      <path class="diamond" d="M0 -{half + 2}L{half + 2} 0 0 {half + 2} -{half + 2} 0Z" />
    {:else}<circle r={half - 1} />{/if}
    <path
      transform="translate(-10 -10) scale(.833)"
      d={icons[mark.cue.markKind ?? 'waves']}
      fill="none"
      stroke-width="2.5"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
    {#each [danger ? '!' : '', mark.count ? '+' : ''] as symbol, i}
      {#if symbol}
        <g transform="translate({half - 3} {(i ? 1 : -1) * (half - 3)})">
          <circle r="8" fill="white" stroke="#101722" />
          <text y="5" text-anchor="middle" style="font:bold 15px system-ui" stroke="none">{symbol}</text>
        </g>
      {/if}
    {/each}
  </g>
</svg>
{#if mark.tag}
  <span class="sound-name" style="left:{mark.tag.left}px;top:{mark.tag.top}px">{mark.name}</span>
{/if}

<style>
  :global(.sound-name) {
    position: absolute;
    width: max-content;
    background: #101722;
    color: white;
    border: 1px solid white;
    border-radius: 6px;
    padding: 3px 8px;
    font-size: calc(14px * var(--ts, 1));
    line-height: 1.3;
  }
</style>

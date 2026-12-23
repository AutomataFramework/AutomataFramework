<script lang="ts">
  import { getHost, type HudPieceProps } from '@automataframework/shell/kit'
  import { openGoals } from '../journal/goals.ts'
  import type { GoalsFile } from '../journal/schema.ts'
  let { item }: HudPieceProps = $props()
  const {
    game,
    t,
    drawnTick,
    hints,
    parts: { playerPosition },
  } = getHost()
  const file = $derived(game.file('goals', String(item.goals)) as GoalsFile)
  const goal = $derived.by(() => {
    void $drawnTick
    return openGoals(file, game.memory(typeof item.player === 'number' ? item.player : undefined)).find(
      (one) => !one.optional,
    )
  })
  let line = $state<HTMLElement>()
  $effect(() => {
    const player = $playerPosition
    if (!line) return
    if (!player) {
      line.style.visibility = ''
      return
    }
    const node = line
    function fit() {
      const { canvas, scale, view } = hints.view()
      const x = canvas.left + (player!.x - view.left) * scale,
        y = canvas.top + (player!.y - view.top) * scale
      const rect = node.getBoundingClientRect()
      const near = (a: number, b: number, c: number, d: number) =>
        a < rect.right + 8 && b > rect.left - 8 && c < rect.bottom + 8 && d > rect.top - 8
      const pair = node.closest('.hud')?.querySelector('.select-pair')?.getBoundingClientRect()
      node.style.visibility =
        near(x - 16, x + 16, y - 16, y + 16) || (pair && near(pair.left, pair.right, pair.top, pair.bottom))
          ? 'hidden'
          : ''
    }
    const resize = new ResizeObserver(fit)
    resize.observe(node)
    fit()
    return () => resize.disconnect()
  })
</script>

<span aria-live="polite" aria-atomic="true"
  >{#if goal}<b bind:this={line}
      ><svg aria-hidden="true" width="20" height="22" viewBox="0 0 20 22"
        ><path d="M3 21V2H18L14 8L18 14H3" fill="#ffce32" stroke="currentColor" stroke-width="2" /></svg
      ><span>{$t(goal.words)}</span></b
    >{/if}</span
>

<style>
  b {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 10px;
    border-radius: 8px;
    background: var(--page);
    border: 1px solid;
    white-space: normal;
    min-width: min-content;
    width: max-content;
    max-width: min(54cqw, 22em);
    line-height: 1.15;
    text-wrap: balance;
  }
  @container (max-height:260px) {
    :global(.slot.top) b {
      padding-block: 2px;
      translate: -7cqw calc(5px - 0.7em);
    }
  }
  svg {
    flex: none;
  }
</style>

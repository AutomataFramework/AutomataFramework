<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { goalStatus } from '../journal/goals.ts'
  import type { GoalsFile } from '../journal/schema.ts'
  let { id, player }: { id: string; player: number } = $props()
  const { game, t } = getHost()
  const file = $derived(game.file('goals', id) as GoalsFile)
  const goals = $derived(
    file.goals
      .map((goal) => ({
        words: goal.words,
        optional: goal.optional,
        status: goalStatus(file, game.memory(player), goal.id),
      }))
      .filter((goal) => goal.status !== 'locked'),
  )
  const open = $derived(
    goals.filter((goal) => goal.status === 'open').toSorted((a, b) => Number(!!a.optional) - Number(!!b.optional)),
  )
</script>

{#each [open, goals.filter((goal) => goal.status !== 'open')] as group, index}
  {#if group.length}<h2>{$t(index ? 'goalsDone' : 'goalsNow')}</h2>{/if}
  {#each group as goal}
    <div class="entry" class:closed={goal.status === 'closed'}>
      <span aria-hidden="true">{goal.status === 'closed' ? '⊘' : index ? '✓' : goal.optional ? '◌' : '○'}</span>
      <div>
        {$t(goal.words)}
        {#if goal.status === 'closed'}<small>{$t('goalClosed')}</small>{:else if goal.optional}<small
            >{$t('goalOptional')}</small
          >{/if}
      </div>
    </div>
  {/each}
{/each}
{#if !goals.length}{$t('goalsNone')}{/if}

<style>
  small {
    display: block;
    font-weight: bold;
  }
  span {
    font-size: 1.35em;
  }
  .entry.closed {
    border: 2px dashed;
    background: transparent;
  }
</style>

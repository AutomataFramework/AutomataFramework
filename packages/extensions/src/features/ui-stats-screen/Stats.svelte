<script lang="ts">
  import { getHost, type TabProps } from '@automataframework/shell/kit'
  import { earned, statCount, type StatsFile } from '../stats/stats.ts'
  import Rows from '../ui-whole-rows/Rows.svelte'
  let { tab, screen, short = false }: TabProps = $props()
  const { game, t, assetUrl, drawnTick, readPath } = getHost()
  const file = $derived(game.file('stats', String(tab['stats'])) as StatsFile)
  let selected = $state<string>()
  const data = $derived.by(() => {
    void $drawnTick
    const memory = game.memory(screen.player)
    return {
      counts: file.counts.map((entry) => ({
        label: entry.label,
        value: entry.shows ? readPath(entry.shows) : statCount(file, memory, entry.id),
      })),
      rows: file.achievements.map((entry) => {
        const done = earned(file, memory, entry.id)
        return entry.hidden && !done
          ? { id: entry.id, name: 'achievementHidden', icon: undefined, says: undefined, done }
          : Object.assign({}, entry, { done })
      }),
    }
  })
  const choice = $derived(data.rows.find((row) => row.id === selected) ?? data.rows[0])
</script>

<div data-pack class:short>
  <main>
    <dl>
      {#each data.counts as count, index (index)}
        <div>
          <dt>{$t(count.label)}</dt>
          <dd>{count.value}</dd>
        </div>
      {/each}
    </dl>
    {#if !short && choice}<strong>{$t('achievements')}</strong>{/if}
    <Rows {short} count={data.rows.length}>
      {#each data.rows as row (row.id)}
        <button aria-pressed={choice === row} onfocus={() => (selected = row.id)} onclick={() => (selected = row.id)}>
          <span>
            <i class:done={row.done}>
              {#if row.icon}<img width="18" alt="" src={assetUrl(row.icon)} />{/if}
              {row.done ? '✓' : row.icon ? '' : row.name === 'achievementHidden' ? '?' : '☆'}</i
            >
            {$t(row.name)}
          </span>
        </button>
      {/each}
    </Rows>
  </main>
  {#if choice}
    <article>
      <strong>{$t(choice.name)}</strong>
      {#if choice.says}<p>{$t(choice.says)}</p>{/if}
    </article>
  {/if}
</div>

<style>
  [data-pack] {
    height: 100%;
    display: flex;
    gap: 8px;
    padding: 6px 10px;
    container-type: inline-size;
  }
  main {
    min-height: 0;
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  dl {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    max-height: 50%;
    overflow: auto;
    margin: 0 8px 10px;
  }
  dt {
    font-size: 0.85em;
  }
  dd {
    font-weight: bold;
    margin: 0;
  }
  i {
    border-radius: 50%;
    border: 2px dashed;
    display: flex;
    width: 36px;
    height: 36px;
    align-items: center;
    justify-content: center;
    font-style: normal;
  }
  .done {
    background: var(--primary);
    color: var(--primary-words);
    border: 0;
  }
  article {
    width: 36%;
    border: 2px solid var(--line);
    border-radius: 10px;
    padding: 8px;
    align-self: start;
    max-height: 100%;
    overflow: auto;
  }
  .short article {
    width: 43%;
    align-self: stretch;
  }
  .short dl {
    margin-bottom: 0;
    gap: 0 10px;
    max-height: calc(100% - 72px);
  }
  .short dl div {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .short {
    padding: 2px 8px;
  }
  @container (width<580px) {
    dl {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (max-width: 599px) and (min-height: 261px) {
    [data-pack] {
      flex-direction: column;
    }
    article {
      width: 100%;
      min-height: 90px;
      max-height: 38%;
    }
  }
</style>

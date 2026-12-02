// The playable preview for every pull request (`.github/workflows/preview.yml`). The workflow builds the shell's test
// game from the pull request's code, uploads it to the `automata-framework-preview` Worker (`preview/wrangler.jsonc`)
// under the alias `pr-<number>`, and keeps one comment on the pull request with the link. The link stays the same on
// every push and always plays the newest one. A merge to `main` deploys the Worker itself, so its own link plays `main`.
//
//   node scripts/preview.ts build <folder>   builds the test game into <folder>
//   node scripts/preview.ts link <log>       prints the link from wrangler's upload output, or fails
//   node scripts/preview.ts comment          writes or updates the comment (GH_TOKEN, GITHUB_REPOSITORY, PR, SHA, LINK)
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs'

/** The first line of the comment this job keeps, so the next push finds it. */
export const marker = '<!-- automata-preview -->'

const bot = 'github-actions[bot]'

/** The link from `wrangler versions upload` output: the pull request's alias link, else the one-version link. */
export function previewLink(log: string): string | null {
  const find = (label: string) => new RegExp(`^${label}:\\s*(https://\\S+)\\s*$`, 'm').exec(log)?.[1] ?? null
  return find('Version Preview Alias URL') ?? find('Version Preview URL')
}

export function commentBody(link: string, sha: string): string {
  return [
    marker,
    `**[Play the test game for this pull request](${link})**`,
    '',
    `Built from \`${sha.slice(0, 7)}\`. The link stays the same and plays the newest push.`,
  ].join('\n')
}

interface Comment {
  id: number
  body?: string | null
  user?: { login: string } | null
}

/** The comment this job wrote before, if any: only the bot's, so a person quoting the marker is left alone. */
export function ourComment(comments: Comment[]): number | null {
  return comments.find((c) => c.user?.login === bot && c.body?.startsWith(marker))?.id ?? null
}

async function github(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`https://api.github.com/${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${process.env.GH_TOKEN}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
    },
  })
  if (!response.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path}: ${response.status}`)
  return response.json()
}

async function comment(): Promise<void> {
  const { GITHUB_REPOSITORY: repo, PR: pr, SHA: sha, LINK: link } = process.env
  if (!repo || !pr || !sha || !link) throw new Error('comment needs GITHUB_REPOSITORY, PR, SHA and LINK')
  const body = JSON.stringify({ body: commentBody(link, sha) })
  const comments: Comment[] = []
  for (let page = 1; ; page += 1) {
    // oxlint-disable-next-line no-await-in-loop -- pages come one after another
    const batch = (await github(`repos/${repo}/issues/${pr}/comments?per_page=100&page=${page}`)) as Comment[]
    comments.push(...batch)
    if (batch.length < 100) break
  }
  const id = ourComment(comments)
  if (id === null) await github(`repos/${repo}/issues/${pr}/comments`, { method: 'POST', body })
  else await github(`repos/${repo}/issues/comments/${id}`, { method: 'PATCH', body })
  console.log(`${id === null ? 'Added' : 'Updated'} the preview comment: ${link}`)
}

async function build(to: string): Promise<void> {
  const { buildTestGame } = await import('../packages/shell/tests/lib/test-game.ts')
  const built = await buildTestGame()
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  cpSync(built, to, { recursive: true })
  console.log(`Built the test game into ${to}`)
}

if (import.meta.main) {
  const [command, arg] = process.argv.slice(2)
  if (command === 'build' && arg) await build(arg)
  else if (command === 'link' && arg) {
    const link = previewLink(readFileSync(arg, 'utf8'))
    if (!link) throw new Error('wrangler printed no preview link')
    console.log(link)
  } else if (command === 'comment') await comment()
  else throw new Error('use: build <folder> | link <log> | comment')
}

import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { commentBody, games, marker, ourComment, previewLink } from '../../scripts/preview.ts'

// What `wrangler versions upload --preview-alias pr-67` prints (wrangler 4.168.0), trimmed.
const uploaded = `
 ⛅️ wrangler 4.168.0
───────────────────
🌀 Building list of assets...
✨ Success! Uploaded 12 files (2.31 sec)
Worker Startup Time: 3 ms
Uploaded automata-framework-preview (4.20 sec)
Worker Version ID: 0c1d2e3f-4a5b-6c7d-8e9f-0a1b2c3d4e5f
Version Preview URL: https://0c1d2e3f-automata-framework-preview.ruken-beta.workers.dev
Version Preview Alias URL: https://pr-67-automata-framework-preview.ruken-beta.workers.dev
`

describe('previewLink', () => {
  test('takes the pull request link, which stays the same on every push', () => {
    expect(previewLink(uploaded)).toBe('https://pr-67-automata-framework-preview.ruken-beta.workers.dev')
  })

  test('falls back to the one-version link when there is no pull request link', () => {
    const noAlias = uploaded.replace(/^Version Preview Alias URL.*$/m, '')
    expect(previewLink(noAlias)).toBe('https://0c1d2e3f-automata-framework-preview.ruken-beta.workers.dev')
  })

  test('gives nothing when wrangler printed no link, so the job fails instead of posting a dead one', () => {
    expect(previewLink('✘ [ERROR] Authentication error [code: 10000]')).toBeNull()
    expect(previewLink('Version Preview URL: http://example.com')).toBeNull()
  })
})

describe('commentBody', () => {
  test('gives the link first, in plain words, with the commit it was built from', () => {
    const body = commentBody('https://pr-67-x.ruken-beta.workers.dev', '1a2b3c4d5e6f')
    expect(body.startsWith(marker)).toBe(true)
    expect(body).toContain('**[Play the test game for this pull request](https://pr-67-x.ruken-beta.workers.dev)**')
    expect(body).toContain('`1a2b3c4`')
  })

  test('also links the 3D level, so the 3D stage can be tried too', () => {
    const body = commentBody('https://pr-67-x.ruken-beta.workers.dev', '1a2b3c4d5e6f')
    expect(body).toContain('**[Walk the 3D level](https://pr-67-x.ruken-beta.workers.dev/3d/)**')
  })
})

describe('games', () => {
  test('builds the test game at the top and the 3D level under 3d/, each from a game folder with a page', () => {
    expect(games.map((game) => game.folder)).toEqual(['', '3d'])
    for (const game of games) expect(existsSync(join(game.source, 'index.html'))).toBe(true)
  })
})

describe('ourComment', () => {
  test('finds the one comment this job wrote before, so a push updates it instead of adding another', () => {
    const comments = [
      { id: 1, body: 'a review', user: { login: 'mcthaydt' } },
      { id: 2, body: `${marker}\nold link`, user: { login: 'github-actions[bot]' } },
    ]
    expect(ourComment(comments)).toBe(2)
  })

  test('ignores a person quoting the marker', () => {
    expect(ourComment([{ id: 3, body: `${marker} quoted`, user: { login: 'mcthaydt' } }])).toBeNull()
  })
})

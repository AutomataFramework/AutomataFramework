import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const review = readFileSync(new URL('../REVIEW.md', import.meta.url), 'utf8')
const experience = review.split('## Experience\n')[1]?.split(/\n## /)[0] ?? ''
const craft = experience.split('### Visual craft\n')[1]?.split(/\n### /)[0] ?? ''

test('visual audits cover all eleven points and show evidence for findings', () => {
  const points = [
    'Composition',
    'Leading lines',
    'Value hierarchy',
    'Colour scripting',
    'Silhouette readability',
    'Lighting atmosphere',
    'Material separation',
    'Camera feel',
    'Interactivity',
    'Pixel clarity and temporal stability',
    'Detail density, signage and storytelling',
  ]
  for (const point of points) expect(craft).toContain(`- **${point}.** `)
  expect(craft).toContain('only clipping, contrast and overlap has not done a visual audit')
  expect(craft).toContain('inspection picture as evidence')
})

test('the owner reviews each milestone and approves target frames before work starts', () => {
  const rules = experience.replace(/\s+/g, ' ')
  expect(rules).toContain('R1, R2, R3, R4 and each phase of R5')
  expect(rules).toContain('direct preview links and inspection pictures')
  expect(rules).toContain('No unit of the next milestone may merge until the owner')
  expect(rules).toContain('owner must approve three target mockup frames')
  expect(rules).toContain('day, dusk and night at 512 × 288')
  expect(rules).toContain('for `/looks/` before R2-4')
  expect(rules).toContain('for Lantern Yard before R5-7')
  expect(rules).toContain('each inspection picture beside its approved target')
})

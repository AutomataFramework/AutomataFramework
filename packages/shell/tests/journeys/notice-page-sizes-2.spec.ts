// Step 10a S10a-1d, criteria 5 and 6 in 620 by 212, the Site's box, the tablet and the computer: both full pages fill the box with their button
// whole in each language and look, and the menu, Settings and pause are whole after. Two files, so no browser piece
// takes all eight sizes.
import { test } from '../lib/fixture.ts'
import { boxes, sizeCase, sizeTitle } from '../lib/notice-page.ts'
import { closeSix, six } from '../lib/six-languages.ts'

test.afterAll(closeSix)

for (const size of boxes.slice(4, 8))
  for (const language of six) test(sizeTitle(size, language), sizeCase(size, language))

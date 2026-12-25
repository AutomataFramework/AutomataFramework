import { spriteCard2D, spriteState2D } from '../../packages/2d/src/shaders/sprite-card.ts'
import { cardFixture } from '../../packages/3d/tests/features/render-graph/cards.ts'
export const { forward, post } = cardFixture(spriteCard2D, spriteState2D)

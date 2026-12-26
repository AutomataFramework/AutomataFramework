import { quadCard, quadState } from '../../packages/core/src/render/shaders/quad-card.ts'
import { cardFixture } from '../../packages/3d/tests/features/render-graph/cards.ts'
export const { forward, post } = cardFixture(quadCard, quadState)

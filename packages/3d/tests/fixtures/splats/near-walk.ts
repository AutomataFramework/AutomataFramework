import { splatExtent } from '../../../src/shaders/splat/constants.ts'

/** The centre crosses the near plane after four 60 Hz steps through one depth radius. */
export const nearWalk = {
  near: 0.2,
  depthRadius: 0.1,
  step: 1.5 / 60,
  get scaleZ() {
    return this.depthRadius / splatExtent
  },
  distance(frame: number) {
    return this.near + this.depthRadius - frame * this.step
  },
}
